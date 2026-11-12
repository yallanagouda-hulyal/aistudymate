import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Student, LoginInput, RegisterInput, OnboardingInput } from '../types/auth';
import { authApi } from '../services/authApi';

interface AuthContextType {
  student: Student | null;
  loading: boolean;
  login: (data: LoginInput) => Promise<Student>;
  register: (data: RegisterInput) => Promise<Student>;
  logout: () => Promise<void>;
  updateOnboarding: (data: OnboardingInput) => Promise<Student>;
  refreshStudent: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [student, setStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Check current session on mount via /api/auth/me using HttpOnly cookie
  const refreshStudent = async () => {
    try {
      const res = await authApi.getMe();
      if (res.success && res.data.student) {
        setStudent(res.data.student);
      } else {
        setStudent(null);
      }
    } catch {
      setStudent(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshStudent();
  }, []);

  const login = async (data: LoginInput): Promise<Student> => {
    const res = await authApi.login(data);
    setStudent(res.data.student);
    return res.data.student;
  };

  const register = async (data: RegisterInput): Promise<Student> => {
    const res = await authApi.register(data);
    setStudent(res.data.student);
    return res.data.student;
  };

  const logout = async (): Promise<void> => {
    try {
      await authApi.logout();
    } finally {
      setStudent(null);
    }
  };

  const updateOnboarding = async (data: OnboardingInput): Promise<Student> => {
    const res = await authApi.completeOnboarding(data);
    setStudent(res.data.student);
    return res.data.student;
  };

  return (
    <AuthContext.Provider
      value={{
        student,
        loading,
        login,
        register,
        logout,
        updateOnboarding,
        refreshStudent,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
