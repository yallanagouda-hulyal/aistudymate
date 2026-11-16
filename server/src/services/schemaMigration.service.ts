import mongoose from 'mongoose';
import { Student } from '../models/Student.js';
import { Note, Summary, MindMap, Flashcard } from '../models/NoteAndSummary.js';

const KANNADA_SCRIPT_REGEX = /[\u0C80-\u0CFF]/;

function containsKannadaScript(value: unknown): boolean {
  if (typeof value === 'string') {
    return KANNADA_SCRIPT_REGEX.test(value);
  }
  if (Array.isArray(value)) {
    return value.some((item) => containsKannadaScript(item));
  }
  if (value && typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).some((v) => containsKannadaScript(v));
  }
  return false;
}

export interface OwnershipMigrationResult {
  dryRun: boolean;
  mindMapsScanned: number;
  mindMapsMigrated: number;
  mindMapsAlreadyCanonical: number;
  mindMapsSkipped: number;
  flashcardsScanned: number;
  flashcardsMigrated: number;
  flashcardsAlreadyCanonical: number;
  flashcardsSkipped: number;
}

export interface LanguageMigrationResult {
  dryRun: boolean;
  studentsMigrated: number;
  notesMigrated: number;
  summariesMigrated: number;
  mindMapsMigrated: number;
  flashcardsMigrated: number;
  skippedNonEnglishContent: number;
}

export interface FullSchemaMigrationResult {
  ownership: OwnershipMigrationResult;
  language: LanguageMigrationResult;
}

export class SchemaMigrationService {
  /**
   * Safely and idempotently migrates legacy MindMap and Flashcard records that
   * stored a physical `userId` field instead of `studentId`.
   * Preserves all student data and never overwrites an existing valid `studentId`.
   */
  public static async migrateLegacyOwnershipFields(
    options: { dryRun?: boolean; filterIds?: mongoose.Types.ObjectId[] } = {}
  ): Promise<OwnershipMigrationResult> {
    const dryRun = options.dryRun === true;
    const baseFilter =
      options.filterIds && options.filterIds.length > 0
        ? { _id: { $in: options.filterIds } }
        : {};

    const result: OwnershipMigrationResult = {
      dryRun,
      mindMapsScanned: 0,
      mindMapsMigrated: 0,
      mindMapsAlreadyCanonical: 0,
      mindMapsSkipped: 0,
      flashcardsScanned: 0,
      flashcardsMigrated: 0,
      flashcardsAlreadyCanonical: 0,
      flashcardsSkipped: 0,
    };

    // 1. Migrate MindMap collection
    const rawMindMaps = await MindMap.collection.find(baseFilter).toArray();
    result.mindMapsScanned = rawMindMaps.length;

    for (const doc of rawMindMaps) {
      const hasStudentId = doc.studentId instanceof mongoose.Types.ObjectId || typeof doc.studentId === 'string';
      const hasLegacyUserId = doc.userId instanceof mongoose.Types.ObjectId || typeof doc.userId === 'string';

      if (hasStudentId && !hasLegacyUserId) {
        result.mindMapsAlreadyCanonical++;
        continue;
      }

      if (hasLegacyUserId) {
        const targetStudentId = hasStudentId
          ? new mongoose.Types.ObjectId(String(doc.studentId))
          : new mongoose.Types.ObjectId(String(doc.userId));

        if (!dryRun) {
          await MindMap.collection.updateOne(
            { _id: doc._id },
            {
              $set: { studentId: targetStudentId },
              $unset: { userId: '' },
            }
          );
        }
        result.mindMapsMigrated++;
      } else {
        result.mindMapsSkipped++;
      }
    }

    // 2. Migrate Flashcard collection
    const rawFlashcards = await Flashcard.collection.find(baseFilter).toArray();
    result.flashcardsScanned = rawFlashcards.length;

    for (const doc of rawFlashcards) {
      const hasStudentId = doc.studentId instanceof mongoose.Types.ObjectId || typeof doc.studentId === 'string';
      const hasLegacyUserId = doc.userId instanceof mongoose.Types.ObjectId || typeof doc.userId === 'string';

      if (hasStudentId && !hasLegacyUserId) {
        result.flashcardsAlreadyCanonical++;
        continue;
      }

      if (hasLegacyUserId) {
        const targetStudentId = hasStudentId
          ? new mongoose.Types.ObjectId(String(doc.studentId))
          : new mongoose.Types.ObjectId(String(doc.userId));

        if (!dryRun) {
          await Flashcard.collection.updateOne(
            { _id: doc._id },
            {
              $set: { studentId: targetStudentId },
              $unset: { userId: '' },
            }
          );
        }
        result.flashcardsMigrated++;
      } else {
        result.flashcardsSkipped++;
      }
    }

    return result;
  }

  /**
   * Safely and idempotently normalizes legacy non-English language metadata
   * ('Kannada' -> 'English' on Student; 'kn' -> 'en' on Note, Summary, MindMap, Flashcard)
   * ONLY when the generated resource content is actually English (does not contain Kannada script).
   * Never modifies resource text/content and never mislabels non-English generated content as 'en'.
   */
  public static async migrateLegacyLanguageFields(
    options: { dryRun?: boolean; studentIds?: mongoose.Types.ObjectId[] } = {}
  ): Promise<LanguageMigrationResult> {
    const dryRun = options.dryRun === true;
    const studentScope =
      options.studentIds && options.studentIds.length > 0
        ? { _id: { $in: options.studentIds } }
        : {};
    const resourceScope =
      options.studentIds && options.studentIds.length > 0
        ? { studentId: { $in: options.studentIds } }
        : {};

    const studentFilter = {
      ...studentScope,
      preferredLanguage: { $ne: 'English' },
    };
    const resourceLangFilter = {
      ...resourceScope,
      language: { $ne: 'en' },
    };

    const result: LanguageMigrationResult = {
      dryRun,
      studentsMigrated: 0,
      notesMigrated: 0,
      summariesMigrated: 0,
      mindMapsMigrated: 0,
      flashcardsMigrated: 0,
      skippedNonEnglishContent: 0,
    };

    // 1. Student preferredLanguage metadata normalization
    if (dryRun) {
      result.studentsMigrated = await Student.collection.countDocuments(studentFilter);
    } else {
      const studentRes = await Student.collection.updateMany(studentFilter, {
        $set: { preferredLanguage: 'English' },
      });
      result.studentsMigrated = studentRes.modifiedCount;
    }

    // Helper to inspect and migrate resource collection safely without mislabeling Kannada content
    const processResourceCollection = async (
      collection: mongoose.mongo.Collection,
      extractTextFields: (doc: Record<string, unknown>) => unknown[]
    ): Promise<number> => {
      const docs = await collection.find(resourceLangFilter).toArray();
      let migratedCount = 0;

      for (const doc of docs) {
        const textFields = extractTextFields(doc);
        if (containsKannadaScript(textFields)) {
          result.skippedNonEnglishContent++;
          continue;
        }

        if (!dryRun) {
          await collection.updateOne({ _id: doc._id }, { $set: { language: 'en' } });
        }
        migratedCount++;
      }

      return migratedCount;
    };

    result.notesMigrated = await processResourceCollection(Note.collection, (doc) => [
      doc.title,
      doc.content,
      doc.keyPoints,
      doc.definitions,
      doc.formulas,
    ]);

    result.summariesMigrated = await processResourceCollection(Summary.collection, (doc) => [
      doc.title,
      doc.content,
      doc.keyTakeaways,
    ]);

    result.mindMapsMigrated = await processResourceCollection(MindMap.collection, (doc) => [
      doc.title,
      doc.nodes,
      doc.edges,
    ]);

    result.flashcardsMigrated = await processResourceCollection(Flashcard.collection, (doc) => [
      doc.deckName,
      doc.frontQuestion,
      doc.backAnswer,
      doc.explanation,
    ]);

    return result;
  }

  /**
   * Executes both ownership and language schema migrations safely and idempotently.
   */
  public static async runAllSchemaMigrations(
    options: { dryRun?: boolean } = {}
  ): Promise<FullSchemaMigrationResult> {
    const ownership = await this.migrateLegacyOwnershipFields({ dryRun: options.dryRun });
    const language = await this.migrateLegacyLanguageFields({ dryRun: options.dryRun });
    return { ownership, language };
  }
}
