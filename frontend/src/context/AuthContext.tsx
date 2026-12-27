import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../api/client';
import type { Achievement, AuthPayload, ParentProfile, StudentProfile, TeacherProfile, User } from '../types';

interface AuthContextValue {
  user: User | null;
  profile: StudentProfile | TeacherProfile | ParentProfile | null;
  achievements: Achievement[];
  unreadNotifications: number;
  loading: boolean;
  applyAuthPayload: (payload: AuthPayload) => void;
  refreshMe: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StudentProfile | TeacherProfile | ParentProfile | null>(null);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [loading, setLoading] = useState(true);

  const applyAuthPayload = useCallback((payload: AuthPayload) => {
    if (payload.token) setStoredToken(payload.token);
    setUser(payload.user);
    setProfile(payload.profile);
    setAchievements(payload.achievements || []);
    setUnreadNotifications(payload.unread_notifications || 0);
  }, []);

  const refreshMe = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<AuthPayload>('/api/auth/me');
      applyAuthPayload(data);
    } catch {
      setStoredToken(null);
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [applyAuthPayload]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setProfile(null);
    setAchievements([]);
    setUnreadNotifications(0);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        achievements,
        unreadNotifications,
        loading,
        applyAuthPayload,
        refreshMe,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
}
