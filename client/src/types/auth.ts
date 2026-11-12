export interface Student {
  _id: string;
  name: string;
  email: string;
  preferredLanguage: 'English' | 'Kannada';
  targetExams: string[];
  subjects: string[];
  dailyStudyGoal: number;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  success: boolean;
  message?: string;
  data: {
    student: Student;
  };
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  preferredLanguage?: 'English' | 'Kannada';
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface OnboardingInput {
  name?: string;
  preferredLanguage: 'English' | 'Kannada';
  targetExams: string[];
  subjects: string[];
  dailyStudyGoal: number;
}
