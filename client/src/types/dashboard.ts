import { Student } from './auth';

export interface DashboardStatistics {
  documentsUploaded: number;
  notesGenerated: number;
  summariesCreated: number;
  studyPacksSaved: number;
  totalQuizzesAttempted: number;
  averageScorePercentage: number;
  studyStreakDays: number;
}

export interface TodayProgress {
  minutesSpent: number;
  goalMinutes: number;
  percentage: number;
}

export interface DayActivity {
  day: string;
  isToday: boolean;
  hasActivity: boolean;
  activityCount: number;
}

export interface RecentActivityItem {
  id: string;
  type: 'quiz_attempt' | 'note_created' | 'document_uploaded';
  title: string;
  timestamp: string;
  details?: string;
}

export interface DashboardOverviewData {
  student: Student;
  statistics: DashboardStatistics;
  todayProgress: TodayProgress;
  weeklyActivity: DayActivity[];
  recentActivities: RecentActivityItem[];
}

export interface DashboardOverviewResponse {
  success: boolean;
  data: DashboardOverviewData;
}

export interface UpdateProfilePayload {
  name?: string;
  preferredLanguage?: 'English' | 'Kannada';
  targetExams?: string[];
  subjects?: string[];
  dailyStudyGoal?: number;
}
