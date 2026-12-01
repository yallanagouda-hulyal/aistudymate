import { Server } from 'http';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Student } from '../models/Student.js';
import { DocumentModel } from '../models/Document.js';
import { AIJob } from '../models/AIJob.js';
import { MindMap, IMindMapNode, IMindMapEdge } from '../models/NoteAndSummary.js';
import { AIProviderService } from '../services/aiProvider.service.js';
import { AIJobProcessorService } from '../services/aiJobProcessor.service.js';
import { DocumentProcessingService } from '../services/document.service.js';
import { buildValidPdf } from './pdf-builder.js';
import { env } from '../config/env.js';

interface TestResult {
  scenario: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

async function runMindMapTests(): Promise<void> {
  console.log('🧪 Starting Feature 3: AI Mind Maps Backend Integration Tests...\n');

  env.AI_MOCK_MODE = true;

  await connectDatabase();
  const app = createApp();

  const TEST_PORT = 5123;
  const server: Server = app.listen(TEST_PORT);
  const authUrl = `http://127.0.0.1:${TEST_PORT}/api/auth`;
  const aiUrl = `http://127.0.0.1:${TEST_PORT}/api/ai`;

  // Track created resources for clean teardown
  const createdStudentIds: mongoose.Types.ObjectId[] = [];
  const createdDocIds: mongoose.Types.ObjectId[] = [];
  const createdJobIds: mongoose.Types.ObjectId[] = [];
  const createdMindMapIds: mongoose.Types.ObjectId[] = [];

  try {
    // -------------------------------------------------------------
    // SETUP: Register Student A & Student B, Upload Study Document
    // -------------------------------------------------------------
    const emailA = `mindmap_student_a_${Date.now()}@example.com`;
    const passwordA = 'Task3BPass!123';
    let cookieA = '';
    let studentAId = '';

    const resA = await fetch(`${authUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Suresh Kumar',
        email: emailA,
        password: passwordA,
        preferredLanguage: 'English',
      }),
    });
    const cookieHeaderA = resA.headers.get('set-cookie');
    if (cookieHeaderA) cookieA = cookieHeaderA.split(';')[0];
    const dataA: any = await resA.json();
    studentAId = dataA.data.student._id;
    createdStudentIds.push(new mongoose.Types.ObjectId(studentAId));

    // Register Student B (for isolation tests)
    const emailB = `mindmap_student_b_${Date.now()}@example.com`;
    const passwordB = 'Task3BPass!123';
    let cookieB = '';
    let studentBId = '';

    const resB = await fetch(`${authUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Deepa Rao',
        email: emailB,
        password: passwordB,
        preferredLanguage: 'English',
      }),
    });
    const cookieHeaderB = resB.headers.get('set-cookie');
    if (cookieHeaderB) cookieB = cookieHeaderB.split(';')[0];
    const dataB: any = await resB.json();
    studentBId = dataB.data.student._id;
    createdStudentIds.push(new mongoose.Types.ObjectId(studentBId));

    // Create a 3-page verified study document for Student A
    const pdfBuffer = buildValidPdf(
      3,
      'Indian Polity and Constitution Study Guide. Chapter 1: The Union and its Territory. India that is Bharat shall be a Union of States. Chapter 2: Citizenship and Fundamental Rights under Part III. Article 14 guarantees equality before law. Chapter 3: Directive Principles of State Policy under Part IV establishing a welfare state.'
    );

    const docUploadResult = await DocumentProcessingService.processAndStoreDocument({
      studentId: studentAId,
      originalFileName: 'Indian_Polity_Study_Guide.pdf',
      buffer: pdfBuffer,
    });
    const docAId = docUploadResult._id.toString();
    createdDocIds.push(new mongoose.Types.ObjectId(docAId));

    // -------------------------------------------------------------
    // SCENARIO 1: Model validation & canonical ownership
    // -------------------------------------------------------------
    {
      const mindMap = await MindMap.create({
        studentId: new mongoose.Types.ObjectId(studentAId),
        documentId: new mongoose.Types.ObjectId(docAId),
        title: 'Polity Architecture MindMap',
        centralTheme: 'Indian Constitution Overview',
        mapType: 'chapter_wise',
        examCode: 'ssc',
        language: 'en',
        rootNodeId: 'root',
        nodes: [
          {
            id: 'root',
            label: 'Indian Constitution',
            category: 'Central Theme',
            details: 'Core supreme legal document of India.',
            parentId: null,
            level: 0,
            pageReferences: [1, 2],
          },
        ],
        edges: [],
        sourcePageReferences: [1, 2],
      });
      createdMindMapIds.push(mindMap._id as mongoose.Types.ObjectId);

      const rawDoc = await MindMap.collection.findOne({ _id: mindMap._id });
      const passesBsonCanonical =
        rawDoc !== null &&
        String(rawDoc.studentId) === studentAId &&
        rawDoc.userId === undefined &&
        String(mindMap.userId) === studentAId &&
        mindMap.mapType === 'chapter_wise';

      results.push({
        scenario: '1. MindMap model enforces canonical studentId in BSON, userId virtual alias, and mapType',
        passed: passesBsonCanonical,
        details: `studentId=${rawDoc?.studentId}, userId=${rawDoc?.userId}, virtual=${mindMap.userId}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 2: All three map types validation (chapter_wise, topic_wise, comprehensive)
    // -------------------------------------------------------------
    {
      let allTypesValid = true;
      const testTypes = ['chapter_wise', 'topic_wise', 'comprehensive'] as const;

      for (const t of testTypes) {
        const mm = await MindMap.create({
          studentId: new mongoose.Types.ObjectId(studentAId),
          documentId: new mongoose.Types.ObjectId(docAId),
          title: `Test ${t} map`,
          centralTheme: `Theme for ${t}`,
          mapType: t,
          language: 'en',
          rootNodeId: 'root',
          nodes: [{ id: 'root', label: 'Theme', parentId: null, level: 0 }],
          edges: [],
        });
        createdMindMapIds.push(mm._id as mongoose.Types.ObjectId);
        if (mm.mapType !== t) allTypesValid = false;
      }

      // Invalid mapType should be rejected by schema
      let invalidRejected = false;
      try {
        await MindMap.create({
          studentId: new mongoose.Types.ObjectId(studentAId),
          documentId: new mongoose.Types.ObjectId(docAId),
          title: 'Invalid Map',
          mapType: 'unsupported_mode' as any,
          nodes: [{ id: 'root', label: 'Theme' }],
        });
      } catch {
        invalidRejected = true;
      }

      results.push({
        scenario: '2. MindMap schema supports chapter_wise, topic_wise, and comprehensive map types, and rejects invalid types',
        passed: allTypesValid && invalidRejected,
        details: `allTypesValid=${allTypesValid}, invalidRejected=${invalidRejected}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 3: AI structured output generation & mock generator
    // -------------------------------------------------------------
    {
      const { output, usage } = await AIProviderService.generateMindMap({
        documentTitle: 'Indian_Polity_Study_Guide.pdf',
        pages: [
          { pageNumber: 1, text: 'Part I The Union and its Territory. India shall be a Union of States.' },
          { pageNumber: 2, text: 'Part III Fundamental Rights. Article 14 Equality before law.' },
        ],
        mapType: 'topic_wise',
        targetExam: 'SSC CGL',
        maxDepth: 3,
      });

      const hasRoot = output.nodes.some((n) => n.id === output.rootNodeId && n.level === 0 && !n.parentId);
      const nodeCountValid = output.nodes.length >= 5;
      const hasEdges = output.edges.length >= 4;
      const usageValid = usage.inputTokens > 0 && usage.outputTokens > 0;

      results.push({
        scenario: '3. AIProviderService.generateMindMap produces valid structured output with root, hierarchy, and usage tokens',
        passed: hasRoot && nodeCountValid && hasEdges && usageValid,
        details: `nodesCount=${output.nodes.length}, edgesCount=${output.edges.length}, rootId=${output.rootNodeId}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 4: Invalid JSON handling in validateAndSanitizeMindMapOutput
    // -------------------------------------------------------------
    {
      let malformedCaught = false;
      let nonObjectCaught = false;

      try {
        AIProviderService.validateAndSanitizeMindMapOutput('{"title": "Broken JSON', [1, 2]);
      } catch (err: any) {
        malformedCaught = true;
      }

      try {
        AIProviderService.validateAndSanitizeMindMapOutput(null, [1, 2]);
      } catch (err: any) {
        nonObjectCaught = true;
      }

      results.push({
        scenario: '4. validateAndSanitizeMindMapOutput rejects malformed JSON and null payloads',
        passed: malformedCaught && nonObjectCaught,
        details: `malformedCaught=${malformedCaught}, nonObjectCaught=${nonObjectCaught}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 5: Invalid node hierarchy (duplicate IDs, multiple roots, orphan nodes)
    // -------------------------------------------------------------
    {
      let duplicateIdCaught = false;
      let multiRootCaught = false;
      let orphanNodeCaught = false;
      let missingParentCaught = false;

      // 1. Duplicate node ID
      try {
        AIProviderService.validateAndSanitizeMindMapOutput(
          {
            title: 'Dup ID Test',
            centralTheme: 'Test',
            nodes: [
              { id: 'root', label: 'Root', parentId: null, level: 0 },
              { id: 'branch-1', label: 'B1', parentId: 'root', level: 1 },
              { id: 'branch-1', label: 'B2 duplicate', parentId: 'root', level: 1 },
            ],
            edges: [],
          },
          [1]
        );
      } catch (err: any) {
        duplicateIdCaught = err.message.includes('duplicate node ID');
      }

      // 2. Multiple root nodes
      try {
        AIProviderService.validateAndSanitizeMindMapOutput(
          {
            title: 'Multi Root Test',
            centralTheme: 'Test',
            nodes: [
              { id: 'root-1', label: 'R1', parentId: null, level: 0 },
              { id: 'root-2', label: 'R2', parentId: null, level: 0 },
              { id: 'node-3', label: 'N3', parentId: 'root-1', level: 1 },
            ],
            edges: [],
          },
          [1]
        );
      } catch (err: any) {
        multiRootCaught = err.message.includes('expected exactly one root node');
      }

      // 3. Orphan node (disconnected from root)
      try {
        AIProviderService.validateAndSanitizeMindMapOutput(
          {
            title: 'Orphan Node Test',
            centralTheme: 'Test',
            nodes: [
              { id: 'root', label: 'Root', parentId: null, level: 0 },
              { id: 'child-1', label: 'C1', parentId: 'root', level: 1 },
              { id: 'orphan-1', label: 'Orphan Parent', parentId: 'orphan-2', level: 1 },
              { id: 'orphan-2', label: 'Orphan Child', parentId: 'orphan-1', level: 2 },
            ],
            edges: [],
          },
          [1]
        );
      } catch (err: any) {
        orphanNodeCaught = err.message.includes('disconnected orphan') || err.message.includes('circular');
      }

      // 4. Missing parent reference
      try {
        AIProviderService.validateAndSanitizeMindMapOutput(
          {
            title: 'Missing Parent Test',
            centralTheme: 'Test',
            nodes: [
              { id: 'root', label: 'Root', parentId: null, level: 0 },
              { id: 'child-1', label: 'C1', parentId: 'root', level: 1 },
              { id: 'child-2', label: 'C2', parentId: 'non-existent-parent', level: 2 },
            ],
            edges: [],
          },
          [1]
        );
      } catch (err: any) {
        missingParentCaught = err.message.includes('references non-existent parentId');
      }

      results.push({
        scenario: '5. validateAndSanitizeMindMapOutput rejects duplicate IDs, multiple roots, orphan nodes, and missing parents',
        passed: duplicateIdCaught && multiRootCaught && orphanNodeCaught && missingParentCaught,
        details: `dup=${duplicateIdCaught}, multiRoot=${multiRootCaught}, orphan=${orphanNodeCaught}, missingParent=${missingParentCaught}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 6: Circular reference detection
    // -------------------------------------------------------------
    {
      let selfRefCaught = false;
      let multiHopCycleCaught = false;

      // 1. Self-reference
      try {
        AIProviderService.validateAndSanitizeMindMapOutput(
          {
            title: 'Self Ref Test',
            centralTheme: 'Test',
            nodes: [
              { id: 'root', label: 'Root', parentId: null, level: 0 },
              { id: 'loop', label: 'Loop Node', parentId: 'loop', level: 1 },
              { id: 'child', label: 'Child', parentId: 'root', level: 1 },
            ],
            edges: [],
          },
          [1]
        );
      } catch (err: any) {
        selfRefCaught = err.message.includes('cannot be its own parent') || err.message.includes('circular');
      }

      // 2. Multi-hop circular reference: A -> B -> C -> B
      try {
        AIProviderService.validateAndSanitizeMindMapOutput(
          {
            title: 'Cycle Test',
            centralTheme: 'Test',
            nodes: [
              { id: 'root', label: 'Root', parentId: null, level: 0 },
              { id: 'node-A', label: 'Node A', parentId: 'root', level: 1 },
              { id: 'node-B', label: 'Node B', parentId: 'node-C', level: 2 },
              { id: 'node-C', label: 'Node C', parentId: 'node-B', level: 3 },
            ],
            edges: [],
          },
          [1]
        );
      } catch (err: any) {
        multiHopCycleCaught = err.message.includes('circular reference') || err.message.includes('disconnected');
      }

      results.push({
        scenario: '6. validateAndSanitizeMindMapOutput rejects self-referential and multi-hop circular hierarchies',
        passed: selfRefCaught && multiHopCycleCaught,
        details: `selfRefCaught=${selfRefCaught}, multiHopCycleCaught=${multiHopCycleCaught}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 7: Fabricated page citation rejection
    // -------------------------------------------------------------
    {
      let fabricatedCaught = false;

      try {
        AIProviderService.validateAndSanitizeMindMapOutput(
          {
            title: 'Citation Test',
            centralTheme: 'Test',
            nodes: [
              { id: 'root', label: 'Root', parentId: null, level: 0, pageReferences: [1] },
              { id: 'branch-1', label: 'B1', parentId: 'root', level: 1, pageReferences: [99] }, // 99 is invalid!
              { id: 'node-1-1', label: 'N1', parentId: 'branch-1', level: 2, pageReferences: [1] },
            ],
            edges: [],
          },
          [1, 2] // Document only has pages 1 and 2
        );
      } catch (err: any) {
        fabricatedCaught = err.message.includes('invalid or fabricated page reference');
      }

      results.push({
        scenario: '7. validateAndSanitizeMindMapOutput rejects fabricated page citations outside document page range',
        passed: fabricatedCaught,
        details: `fabricatedCaught=${fabricatedCaught}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 8: Missing citations preserved as [] (CRITICAL CITATION RULE)
    // -------------------------------------------------------------
    {
      const sanitized = AIProviderService.validateAndSanitizeMindMapOutput(
        {
          title: 'Missing Citation Test',
          centralTheme: 'Test',
          nodes: [
            { id: 'root', label: 'Root', parentId: null, level: 0, pageReferences: [1] },
            { id: 'branch-1', label: 'B1 without citations', parentId: 'root', level: 1 }, // Omitted!
            { id: 'node-1-1', label: 'N1 without citations', parentId: 'branch-1', level: 2, pageReferences: [] }, // Empty!
          ],
          edges: [],
        },
        [1, 2, 3]
      );

      const branch1 = sanitized.nodes.find((n) => n.id === 'branch-1');
      const node11 = sanitized.nodes.find((n) => n.id === 'node-1-1');

      // CRITICAL RULE CHECK:
      // Omitted / empty citations MUST be empty array [], NEVER populated with [1, 2, 3]!
      const branch1PreservedEmpty = Array.isArray(branch1?.pageReferences) && branch1!.pageReferences.length === 0;
      const node11PreservedEmpty = Array.isArray(node11?.pageReferences) && node11!.pageReferences.length === 0;
      const rootPreservedExact = branch1 && node11 && sanitized.nodes[0].pageReferences.join(',') === '1';

      results.push({
        scenario: '8. Critical Citation Rule: missing node citations remain explicitly empty and are never populated with all document pages',
        passed: branch1PreservedEmpty && node11PreservedEmpty && rootPreservedExact,
        details: `b1Len=${branch1?.pageReferences.length}, n11Len=${node11?.pageReferences.length}, root=[${sanitized.nodes[0].pageReferences}]`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 9: English-only output enforcement
    // -------------------------------------------------------------
    {
      let kannadaTitleRejected = false;
      let kannadaNodeRejected = false;

      try {
        AIProviderService.validateAndSanitizeMindMapOutput(
          {
            title: 'ಭಾರತದ ಸಂವಿಧಾನ (Kannada Title)',
            centralTheme: 'Test',
            nodes: [
              { id: 'root', label: 'Root', parentId: null, level: 0 },
              { id: 'b1', label: 'B1', parentId: 'root', level: 1 },
              { id: 'n1', label: 'N1', parentId: 'b1', level: 2 },
            ],
            edges: [],
          },
          [1]
        );
      } catch (err: any) {
        kannadaTitleRejected = err.message.includes('non-English script detected');
      }

      try {
        AIProviderService.validateAndSanitizeMindMapOutput(
          {
            title: 'Valid English Title',
            centralTheme: 'Test',
            nodes: [
              { id: 'root', label: 'Root', parentId: null, level: 0 },
              { id: 'b1', label: 'ಮೂಲಭೂತ ಹಕ್ಕುಗಳು', parentId: 'root', level: 1 }, // Kannada node label!
              { id: 'n1', label: 'N1', parentId: 'b1', level: 2 },
            ],
            edges: [],
          },
          [1]
        );
      } catch (err: any) {
        kannadaNodeRejected = err.message.includes('non-English script detected');
      }

      results.push({
        scenario: '9. validateAndSanitizeMindMapOutput strictly enforces English-only content and rejects non-Latin scripts',
        passed: kannadaTitleRejected && kannadaNodeRejected,
        details: `kannadaTitleRejected=${kannadaTitleRejected}, kannadaNodeRejected=${kannadaNodeRejected}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 10: Idempotent job execution & duplicate persistence protection
    // -------------------------------------------------------------
    {
      // Submit a mindmap job for docA directly
      const job1 = await AIJob.create({
        studentId: new mongoose.Types.ObjectId(studentAId),
        documentId: new mongoose.Types.ObjectId(docAId),
        jobType: 'mindmap',
        configuration: {
          mindMapType: 'chapter_wise',
          targetExam: 'SSC CGL',
          pageRange: { allPages: true },
        },
        status: 'pending',
      });
      createdJobIds.push(job1._id as mongoose.Types.ObjectId);

      // Process job1 to completion
      const processedJob1 = await AIJobProcessorService.processJob(job1._id.toString(), {
        workerId: 'test-mindmap-worker-1',
      });

      const mindMapAfterRun1 = await MindMap.findOne({ sourceJobId: job1._id });
      if (mindMapAfterRun1) {
        createdMindMapIds.push(mindMapAfterRun1._id as mongoose.Types.ObjectId);
      }

      // Simulate a retry/replay with the exact same job ID
      // Reset job status to pending and clear resultId to simulate worker retry
      await AIJob.updateOne(
        { _id: job1._id },
        { $set: { status: 'pending', resultId: null, claimedBy: null, claimToken: null, leaseExpiresAt: null } }
      );

      const processedJob2 = await AIJobProcessorService.processJob(job1._id.toString(), {
        workerId: 'test-mindmap-worker-2',
      });

      const totalMindMapsForJob = await MindMap.countDocuments({ sourceJobId: job1._id });

      const passedIdempotency =
        processedJob1 !== null &&
        processedJob2 !== null &&
        totalMindMapsForJob === 1 &&
        mindMapAfterRun1 !== null;

      results.push({
        scenario: '10. Background worker retries are idempotent and sourceJobId prevents duplicate MindMap persistence',
        passed: passedIdempotency,
        details: `processedJob1=${processedJob1?.status}, processedJob2=${processedJob2?.status}, totalMindMapsForJob=${totalMindMapsForJob}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 11: Document deletion during generation guard & rollback
    // -------------------------------------------------------------
    {
      // Create a unique document that will be marked deleting during generation
      const tempPdf = buildValidPdf(2, 'Unique content for deletion race condition test ' + Date.now());
      const tempDocResult = await DocumentProcessingService.processAndStoreDocument({
        studentId: studentAId,
        originalFileName: 'Unique_Doc_For_Deletion.pdf',
        buffer: tempPdf,
      });
      const tempDocId = tempDocResult._id.toString();
      createdDocIds.push(new mongoose.Types.ObjectId(tempDocId));

      const deletionJob = await AIJob.create({
        studentId: new mongoose.Types.ObjectId(studentAId),
        documentId: new mongoose.Types.ObjectId(tempDocId),
        jobType: 'mindmap',
        configuration: {
          mindMapType: 'comprehensive',
        },
        status: 'pending',
      });
      createdJobIds.push(deletionJob._id as mongoose.Types.ObjectId);

      // Process with hook: right before completion, simulate document deletion (isDeleting = true)
      const workerResult = await AIJobProcessorService.processJob(deletionJob._id.toString(), {
        workerId: 'test-deletion-worker',
        onBeforeComplete: async () => {
          await DocumentModel.updateOne({ _id: tempDocId }, { $set: { isDeleting: true } });
        },
      });

      // Verify no orphaned mind map was persisted
      const orphanedMap = await MindMap.findOne({ documentId: tempDocId });
      const jobAfterCancel = await AIJob.findById(deletionJob._id);

      const deletionGuardPassed = orphanedMap === null && jobAfterCancel?.status === 'failed' && workerResult === null;

      results.push({
        scenario: '11. Document deletion during mind map generation prevents orphaned persistence and cancels job safely',
        passed: deletionGuardPassed,
        details: `orphanedMap=${orphanedMap !== null}, jobStatus=${jobAfterCancel?.status}, workerResult=${workerResult}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 12: Student ownership isolation
    // -------------------------------------------------------------
    {
      // Create a mind map owned by Student A
      const studentAMindMap = await MindMap.create({
        studentId: new mongoose.Types.ObjectId(studentAId),
        documentId: new mongoose.Types.ObjectId(docAId),
        title: 'Student A Private MindMap',
        centralTheme: 'Private Theme',
        mapType: 'comprehensive',
        language: 'en',
        rootNodeId: 'root',
        nodes: [{ id: 'root', label: 'Private Root', parentId: null, level: 0 }],
        edges: [],
      });
      createdMindMapIds.push(studentAMindMap._id as mongoose.Types.ObjectId);

      // Student B tries to GET Student A's mind map
      const getResB = await fetch(`${aiUrl}/mindmaps/${studentAMindMap._id}`, {
        method: 'GET',
        headers: { Cookie: cookieB },
      });

      // Student B tries to DELETE Student A's mind map
      const delResB = await fetch(`${aiUrl}/mindmaps/${studentAMindMap._id}`, {
        method: 'DELETE',
        headers: { Cookie: cookieB },
      });

      // Student A can access their own mind map
      const getResA = await fetch(`${aiUrl}/mindmaps/${studentAMindMap._id}`, {
        method: 'GET',
        headers: { Cookie: cookieA },
      });

      const isolationPassed = getResB.status === 404 && delResB.status === 404 && getResA.status === 200;

      results.push({
        scenario: '12. Student ownership isolation: Student B cannot read or delete Student A MindMap (returns 404)',
        passed: isolationPassed,
        details: `getB=${getResB.status}, delB=${delResB.status}, getA=${getResA.status}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 13: Full API workflow (generate -> list -> get -> delete)
    // -------------------------------------------------------------
    {
      // 1. POST /api/ai/mindmaps/generate
      const genRes = await fetch(`${aiUrl}/mindmaps/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieA,
        },
        body: JSON.stringify({
          documentId: docAId,
          mapType: 'chapter_wise',
          maxDepth: 3,
        }),
      });
      const genData: any = await genRes.json();
      if (genRes.status !== 202) {
        console.error('Scenario 13 POST /mindmaps/generate failed:', genRes.status, genData);
      }
      const jobCreated = genRes.status === 202 && genData.success === true && !!genData.data?.job?._id;
      if (jobCreated) {
        createdJobIds.push(new mongoose.Types.ObjectId(genData.data.job._id));
        // Process job to completion
        await AIJobProcessorService.processJob(genData.data.job._id.toString(), { workerId: 'api-worker' });
      }

      // 2. GET /api/ai/mindmaps
      const listRes = await fetch(`${aiUrl}/mindmaps?documentId=${docAId}`, {
        method: 'GET',
        headers: { Cookie: cookieA },
      });
      const listData: any = await listRes.json();
      const listSuccess = listRes.status === 200 && Array.isArray(listData.data?.mindMaps) && listData.data.mindMaps.length > 0;

      const targetMapId = listData.data?.mindMaps[0]?._id;
      if (targetMapId) {
        createdMindMapIds.push(new mongoose.Types.ObjectId(targetMapId));
      }

      // 3. GET /api/ai/mindmaps/:id
      const getRes = await fetch(`${aiUrl}/mindmaps/${targetMapId}`, {
        method: 'GET',
        headers: { Cookie: cookieA },
      });
      const getData: any = await getRes.json();
      const getSuccess = getRes.status === 200 && getData.data?.mindMap?._id === targetMapId;

      // 4. DELETE /api/ai/mindmaps/:id
      const delRes = await fetch(`${aiUrl}/mindmaps/${targetMapId}`, {
        method: 'DELETE',
        headers: { Cookie: cookieA },
      });
      const delSuccess = delRes.status === 200;

      const apiFlowPassed = jobCreated && listSuccess && getSuccess && delSuccess;

      results.push({
        scenario: '13. AI Mind Maps REST endpoints full lifecycle (generate -> list -> get -> delete) succeeds',
        passed: apiFlowPassed,
        details: `gen=${genRes.status}, list=${listRes.status}, get=${getRes.status}, del=${delRes.status}`,
      });
    }

    // -------------------------------------------------------------------------
    // SCENARIO 14: Mind-Map-Specific Provider Timeout Configuration
    // -------------------------------------------------------------------------
    {
      const mindMapTimeout = AIProviderService.MINDMAP_PROVIDER_TIMEOUT_MS;
      const globalTimeout = env.AI_PROVIDER_TIMEOUT_MS;

      const isMindMapTimeout180s = mindMapTimeout === 180000;
      const isGlobalTimeoutPreserved = globalTimeout === 60000;

      results.push({
        scenario: '14. AIProviderService configures 180-second timeout specific to mind maps while preserving global 60s timeout for Notes/Summaries/Quizzes',
        passed: isMindMapTimeout180s && isGlobalTimeoutPreserved,
        details: `mindMapTimeout=${mindMapTimeout}ms, globalTimeout=${globalTimeout}ms`,
      });
    }

    // -------------------------------------------------------------------------
    // SCENARIO 15: Long-Running Mind Map Background Job Heartbeat & Recovery
    // -------------------------------------------------------------------------
    {
      // Create a pending job
      const longJob = await AIJob.create({
        studentId: new mongoose.Types.ObjectId(studentAId),
        documentId: new mongoose.Types.ObjectId(docAId),
        jobType: 'mindmap',
        configuration: {
          mindMapType: 'comprehensive',
          pageRange: { allPages: true },
          maxDepth: 4,
        },
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
        estimatedInputTokens: 5000,
        estimatedOutputTokens: 2500,
        estimatedCost: 0.002,
      });
      createdJobIds.push(longJob._id);

      // Claim job with custom lease
      const claimResult = await AIJobProcessorService.claimJob(longJob._id.toString(), {
        workerId: 'worker-long-test',
        leaseDurationMs: 60000,
      });

      const claimedSuccessfully =
        claimResult !== null && claimResult.job._id.toString() === longJob._id.toString();

      let heartbeatRenewed = false;
      if (claimedSuccessfully && claimResult) {
        // Simulate heartbeat renewal during long-running processing
        const renewed = await AIJobProcessorService.refreshJobLeaseWithOwnership(
          claimResult.job._id.toString(),
          claimResult.claimToken,
          120000
        );
        heartbeatRenewed =
          renewed !== null &&
          renewed.leaseExpiresAt !== null &&
          new Date(renewed.leaseExpiresAt).getTime() > Date.now();
      }

      // Complete the job via processor
      const processedJob = claimResult
        ? await AIJobProcessorService.executeClaimedJob(claimResult, {
            workerId: 'worker-long-test',
          })
        : null;

      const completedSuccessfully =
        processedJob !== null &&
        processedJob.status === 'completed' &&
        processedJob.resultId !== undefined &&
        processedJob.resultId !== null;

      if (processedJob?.resultId) {
        createdMindMapIds.push(processedJob.resultId as mongoose.Types.ObjectId);
      }

      results.push({
        scenario: '15. Long-running mind map job heartbeat renewal prevents premature lease expiration and completes with valid result',
        passed: claimedSuccessfully && heartbeatRenewed && completedSuccessfully,
        details: `claimed=${claimedSuccessfully}, heartbeat=${heartbeatRenewed}, completed=${completedSuccessfully}`,
      });
    }

  } catch (error: any) {
    console.error('Test execution failed with unexpected error:', error);
    results.push({
      scenario: 'Test Suite Execution',
      passed: false,
      details: error?.message,
    });
  } finally {
    // Teardown created resources
    try {
      if (createdMindMapIds.length > 0) {
        await MindMap.deleteMany({ _id: { $in: createdMindMapIds } });
      }
      if (createdJobIds.length > 0) {
        await AIJob.deleteMany({ _id: { $in: createdJobIds } });
      }
      if (createdDocIds.length > 0) {
        await DocumentModel.deleteMany({ _id: { $in: createdDocIds } });
      }
      if (createdStudentIds.length > 0) {
        await Student.deleteMany({ _id: { $in: createdStudentIds } });
      }
    } catch (cleanupErr) {
      console.warn('Cleanup warning:', cleanupErr);
    }

    server.close();
    await disconnectDatabase();
  }

  // Report Summary
  console.log('\n======================================================');
  console.log('       FEATURE 3: AI MIND MAPS TEST RESULTS');
  console.log('======================================================');

  let passedCount = 0;
  for (const r of results) {
    const status = r.passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${status} - ${r.scenario}`);
    if (r.details) {
      console.log(`         Details: ${r.details}`);
    }
    if (r.passed) passedCount++;
  }

  console.log('======================================================');
  console.log(`Total: ${results.length} | Passed: ${passedCount} | Failed: ${results.length - passedCount}`);
  console.log('======================================================\n');

  if (passedCount !== results.length) {
    process.exit(1);
  }
}

runMindMapTests().catch((err) => {
  console.error('Fatal mindmap test runner error:', err);
  process.exit(1);
});
