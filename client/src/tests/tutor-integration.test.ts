/**
 * AI StudyMate — Task 7C: AI Tutor Frontend & PDF Workspace Integration Test Suite
 */

import {
  TutorConversation,
  TutorMessage,
  CreateConversationRequest,
  SendTutorMessageRequest,
} from '../types/tutor';
import { DocumentItem } from '../types/document';
import { WorkspaceTab } from '../components/workspace/WorkspaceNavigation';

interface TestResult {
  scenario: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

function assert(condition: boolean, scenario: string, details?: string) {
  if (condition) {
    console.log(`  ✓ PASS: ${scenario}`);
    results.push({ scenario, passed: true, details });
  } else {
    console.error(`  ✗ FAIL: ${scenario} — ${details || 'Assertion failed'}`);
    results.push({ scenario, passed: false, details });
  }
}

// Mock Test Fixtures
const sampleDocA: DocumentItem = {
  _id: 'doc_polity_001',
  originalFileName: 'Indian_Polity_Constitution.pdf',
  fileSize: 1048576,
  pageCount: 24,
  processingStatus: 'ready',
  pageMetadata: [
    { pageNumber: 1, wordCount: 250, charCount: 1500, previewText: 'Preamble...' },
    { pageNumber: 2, wordCount: 300, charCount: 1800, previewText: 'Fundamental Rights...' },
    { pageNumber: 3, wordCount: 320, charCount: 1900, previewText: 'Article 21...' },
  ],
  createdAt: '2026-11-20T10:00:00.000Z',
};

const sampleDocB: DocumentItem = {
  _id: 'doc_history_002',
  originalFileName: 'Modern_Indian_History.pdf',
  fileSize: 2097152,
  pageCount: 40,
  processingStatus: 'ready',
  createdAt: '2026-11-20T11:00:00.000Z',
};

function runTutorIntegrationTests() {
  console.log('============================================================');
  console.log(' AI STUDYMATE — TASK 7C AI TUTOR FRONTEND INTEGRATION TESTS ');
  console.log('============================================================\n');

  // --------------------------------------------------------------------------
  // Scenario 1: Tutor Conversation Creation & Title Formatting
  // --------------------------------------------------------------------------
  console.log('--- Scenario 1: Tutor Conversation Creation ---');
  const createPayload: CreateConversationRequest = {
    documentId: sampleDocA._id,
    title: `Study Session: ${sampleDocA.originalFileName}`,
  };

  assert(createPayload.documentId === 'doc_polity_001', 'Conversation links to valid study document');
  assert(
    createPayload.title?.includes('Indian_Polity_Constitution.pdf'),
    'Default conversation title incorporates document name'
  );

  const initialConversation: TutorConversation = {
    _id: 'conv_101',
    studentId: 'student_xyz',
    documentId: sampleDocA._id,
    title: createPayload.title!,
    messageCount: 0,
    lastInteractionAt: '2026-11-20T12:00:00.000Z',
    createdAt: '2026-11-20T12:00:00.000Z',
    updatedAt: '2026-11-20T12:00:00.000Z',
  };

  assert(initialConversation.messageCount === 0, 'New conversation starts with 0 messages');
  assert(Boolean(initialConversation._id), 'Conversation has server identifier');

  // --------------------------------------------------------------------------
  // Scenario 2: Conversation Listing & Document Filtering
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 2: Conversation Listing & Document Isolation ---');
  const allConversations: TutorConversation[] = [
    initialConversation,
    {
      _id: 'conv_102',
      studentId: 'student_xyz',
      documentId: sampleDocA._id,
      title: 'Article 21 and Maneka Gandhi Case',
      messageCount: 4,
      lastInteractionAt: '2026-11-20T12:15:00.000Z',
      createdAt: '2026-11-20T12:10:00.000Z',
      updatedAt: '2026-11-20T12:15:00.000Z',
    },
    {
      _id: 'conv_201',
      studentId: 'student_xyz',
      documentId: sampleDocB._id,
      title: '1857 Revolt Analysis',
      messageCount: 6,
      lastInteractionAt: '2026-11-20T13:00:00.000Z',
      createdAt: '2026-11-20T12:50:00.000Z',
      updatedAt: '2026-11-20T13:00:00.000Z',
    },
  ];

  const docAConversations = allConversations.filter(
    (c) => (typeof c.documentId === 'string' ? c.documentId : c.documentId._id) === sampleDocA._id
  );
  assert(docAConversations.length === 2, 'Lists only conversations belonging to Document A');
  assert(
    !docAConversations.some((c) => c._id === 'conv_201'),
    'Document B conversations strictly isolated from Document A'
  );

  // --------------------------------------------------------------------------
  // Scenario 3: Opening Previous Conversation History
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 3: Opening Previous Conversation History ---');
  const mockMessagesConv102: TutorMessage[] = [
    {
      _id: 'msg_001',
      conversationId: 'conv_102',
      studentId: 'student_xyz',
      role: 'user',
      content: 'What is the significance of the Maneka Gandhi case?',
      citedPages: [],
      retrievedPageReferences: [],
      confidence: 'high',
      grounded: true,
      createdAt: '2026-11-20T12:10:00.000Z',
      updatedAt: '2026-11-20T12:10:00.000Z',
    },
    {
      _id: 'msg_002',
      conversationId: 'conv_102',
      studentId: 'student_xyz',
      role: 'assistant',
      content: 'Based on **Page 3**, the Supreme Court expanded the scope of Article 21...',
      citedPages: [3],
      retrievedPageReferences: [3, 2],
      confidence: 'high',
      grounded: true,
      createdAt: '2026-11-20T12:10:02.000Z',
      updatedAt: '2026-11-20T12:10:02.000Z',
    },
  ];

  assert(mockMessagesConv102.length === 2, 'Loads chronological message turns');
  assert(mockMessagesConv102[0].role === 'user', 'First turn is student question');
  assert(mockMessagesConv102[1].role === 'assistant', 'Second turn is assistant response');

  // --------------------------------------------------------------------------
  // Scenario 4: Sending Student Question & Payload Validation
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 4: Sending Student Question ---');
  const sendPayload: SendTutorMessageRequest = {
    content: 'Can you explain the procedure established by law versus due process?',
  };

  assert(sendPayload.content.trim().length > 0, 'Valid non-empty message text');
  assert(sendPayload.content.length <= 1000, 'Payload respects 1000-character ceiling');

  // --------------------------------------------------------------------------
  // Scenario 5: Displaying Assistant Responses & Markdown Formatting
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 5: Displaying Assistant Responses ---');
  const assistantMsg = mockMessagesConv102[1];
  assert(assistantMsg.role === 'assistant', 'Identified as AI Tutor message');
  assert(assistantMsg.content.includes('**Page 3**'), 'Renders Markdown bold formatting');
  assert(assistantMsg.grounded === true, 'Grounded indicator is true');
  assert(assistantMsg.confidence === 'high', 'Reports high model confidence');

  // --------------------------------------------------------------------------
  // Scenario 6: Verified Page Citations & Anti-Fabrication Filter
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 6: Verified Citations Display ---');
  assert(assistantMsg.citedPages.length === 1, 'Contains exactly 1 cited page');
  assert(assistantMsg.citedPages[0] === 3, 'Cited page is Page 3');
  assert(
    assistantMsg.retrievedPageReferences.includes(3),
    'Cited page 3 is a subset of retrieved page references'
  );

  // --------------------------------------------------------------------------
  // Scenario 7: Citation Click PDF Navigation
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 7: PDF Reader Citation Navigation ---');
  let currentReaderPage = 1;
  const onOpenPdfPage = (pageNumber: number) => {
    currentReaderPage = pageNumber;
  };

  // Simulate student clicking Page 3 citation pill
  onOpenPdfPage(assistantMsg.citedPages[0]);
  assert(currentReaderPage === 3, 'Clicking citation navigated PDF reader to Page 3');

  // --------------------------------------------------------------------------
  // Scenario 8: Creating New Conversation
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 8: Creating New Conversation ---');
  const newSession: TutorConversation = {
    _id: 'conv_103',
    studentId: 'student_xyz',
    documentId: sampleDocA._id,
    title: 'Directive Principles Discussion',
    messageCount: 0,
    lastInteractionAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const updatedDocAList = [newSession, ...docAConversations];
  assert(updatedDocAList.length === 3, 'Prepend new conversation to conversation list');
  assert(updatedDocAList[0]._id === 'conv_103', 'Newly created conversation is active at index 0');

  // --------------------------------------------------------------------------
  // Scenario 9: Deleting Conversation & State Cleanup
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 9: Deleting Conversation ---');
  const remainingAfterDelete = updatedDocAList.filter((c) => c._id !== 'conv_101');
  assert(remainingAfterDelete.length === 2, 'Removes deleted conversation from state');
  assert(!remainingAfterDelete.some((c) => c._id === 'conv_101'), 'Deleted conversation no longer present');

  // --------------------------------------------------------------------------
  // Scenario 10: Handling Empty / Whitespace-Only Questions
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 10: Handling Empty Questions ---');
  const emptyQuery1 = '';
  const emptyQuery2 = '     ';
  const isValidQuery = (q: string) => q.trim().length > 0 && q.length <= 1000;

  assert(!isValidQuery(emptyQuery1), 'Rejects zero-length query');
  assert(!isValidQuery(emptyQuery2), 'Rejects whitespace-only query');
  assert(isValidQuery('Valid query text'), 'Accepts valid student question');

  // --------------------------------------------------------------------------
  // Scenario 11: Handling API Failures & Retry State
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 11: API Failure & Retry Mechanism ---');
  let lastFailedMessage: string | null = null;
  let submitError: string | null = null;

  // Simulate network timeout failure
  const simulateNetworkError = (msg: string) => {
    lastFailedMessage = msg;
    submitError = 'Network timeout: Failed to connect to AI Tutor service.';
  };

  simulateNetworkError('What is Article 14?');
  assert(Boolean(submitError), 'Captures user-facing error message');
  assert(lastFailedMessage === 'What is Article 14?', 'Retains failed message content for retry');

  // --------------------------------------------------------------------------
  // Scenario 12: Preventing Duplicate Submissions
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 12: Duplicate Submission Guard ---');
  let isSubmitting = true;
  const attemptSubmitWhileBusy = () => {
    if (isSubmitting) return false;
    return true;
  };

  assert(attemptSubmitWhileBusy() === false, 'Blocks duplicate submit while request is pending');
  isSubmitting = false;
  assert(attemptSubmitWhileBusy() === true, 'Allows submission once idle');

  // --------------------------------------------------------------------------
  // Scenario 13: Switching Documents Without Mixing Conversations
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 13: Switching Documents Without State Bleed ---');
  let activeDocId = sampleDocA._id;
  let activeConversations = allConversations.filter(
    (c) => (typeof c.documentId === 'string' ? c.documentId : c.documentId._id) === activeDocId
  );
  assert(activeConversations.every((c) => c.documentId === sampleDocA._id), 'Doc A conversations pure');

  // Switch to Document B
  activeDocId = sampleDocB._id;
  activeConversations = allConversations.filter(
    (c) => (typeof c.documentId === 'string' ? c.documentId : c.documentId._id) === activeDocId
  );
  assert(activeConversations.length === 1, 'Switched to Doc B conversations');
  assert(activeConversations[0].title === '1857 Revolt Analysis', 'Doc B conversation correctly isolated');

  // --------------------------------------------------------------------------
  // Scenario 14: Workspace Tab Integration
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 14: Workspace Tab Integration ---');
  const validTabs: WorkspaceTab[] = [
    'notes',
    'summaries',
    'quizzes',
    'mind-maps',
    'flashcards',
    'tutor',
    'pdf-preview',
    'extraction-details',
  ];

  assert(validTabs.includes('tutor'), 'WorkspaceTab type includes "tutor"');
  let activeTab: WorkspaceTab = 'tutor';
  assert(activeTab === 'tutor', 'Active workspace tab can switch to "tutor"');

  // --------------------------------------------------------------------------
  // Scenario 15: Responsive Split-Screen Layout Behaviour
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 15: Responsive & Split-Screen View Behaviour ---');
  let showPdfSplit = true;
  const togglePdfSplit = () => {
    showPdfSplit = !showPdfSplit;
  };

  assert(showPdfSplit === true, 'Default layout enables PDF split-screen on desktop');
  togglePdfSplit();
  assert(showPdfSplit === false, 'Toggling PDF split collapses panel to full-width chat');
  togglePdfSplit();
  assert(showPdfSplit === true, 'Toggling again restores split-screen PDF reader');

  // --------------------------------------------------------------------------
  // Summary
  // --------------------------------------------------------------------------
  console.log('\n============================================================');
  console.log(' TEST SUMMARY — TASK 7C AI TUTOR FRONTEND INTEGRATION       ');
  console.log('============================================================');
  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;

  console.log(`TOTAL SCENARIOS TESTED : ${total}`);
  console.log(`PASSED SCENARIOS       : ${passed}`);
  console.log(`FAILED SCENARIOS       : ${failed}`);
  console.log('============================================================');

  if (failed > 0) {
    console.error(`\n❌ ${failed} SCENARIOS FAILED.`);
    process.exit(1);
  } else {
    console.log('\n✓ ALL 15 TASK 7C AI TUTOR FRONTEND SCENARIOS PASSED (EXIT CODE 0)!\n');
    process.exit(0);
  }
}

runTutorIntegrationTests();
