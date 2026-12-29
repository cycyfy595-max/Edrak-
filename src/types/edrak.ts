export type Language = 'ar' | 'en';
export type ThemeMode = 'dark' | 'light';

export type PageId =
  | 'dashboard'
  | 'courses'
  | 'course-detail'
  | 'lectures'
  | 'lecture-detail'
  | 'quizzes'
  | 'quiz-runner'
  | 'planner'
  | 'athar'
  | 'voice'
  | 'whiteboard'
  | 'library'
  | 'tools'
  | 'specializations'
  | 'community'
  | 'achievements'
  | 'profile'
  | 'settings'
  | 'admin'
  | 'onboarding';

export type AtharRole =
  | 'tutor'
  | 'assistant'
  | 'examiner'
  | 'reviewer'
  | 'analyst'
  | 'coach'
  | 'translator'
  | 'planner'
  | 'researcher';

export type ExplanationStyle =
  | 'simple'
  | 'academic'
  | 'quick'
  | 'step-by-step'
  | 'examples'
  | 'voice-only'
  | 'voice-whiteboard'
  | 'file-based';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  country?: string;
  language: Language;
  stage?: string;
  institution?: string;
  facultyId?: string;
  facultyName?: string;
  department?: string;
  year?: string;
  onboardingComplete?: boolean;
  role: 'student' | 'teacher' | 'admin';
  memoryEnabled?: boolean;
  voiceName?: string;
  voiceSpeed?: number;
  theme?: ThemeMode;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FacultyTool {
  id: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  promptTemplate: string;
}

export interface Faculty {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  accent: 'teal' | 'purple' | 'gold' | 'cyan' | 'emerald' | 'blue';
  iconKey: string;
  departments: string[];
  defaultCourses: string[];
  tools: FacultyTool[];
  references: string[];
}

export interface CourseChapter {
  id: string;
  title: string;
  completed: boolean;
}

export interface Course {
  id: string;
  ownerId: string;
  title: string;
  code?: string;
  instructor?: string;
  description?: string;
  syllabus?: string;
  lecturesCount?: number;
  progress: number;
  color?: string;
  chapters?: CourseChapter[];
  references?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LectureBookmark {
  id: string;
  timeSec: number;
  label: string;
}

export interface Lecture {
  id: string;
  ownerId: string;
  courseId: string;
  courseTitle?: string;
  title: string;
  mediaType: 'video' | 'audio' | 'pdf' | 'text';
  mediaUrl?: string;
  durationMin?: number;
  lastPositionSec?: number;
  completed: boolean;
  notes?: string;
  transcript?: string;
  summary?: string;
  bookmarks?: LectureBookmark[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type QuizQuestionType = 'mcq' | 'tf' | 'fill' | 'short' | 'essay' | 'math' | 'practical' | 'oral';

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  question: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
  points: number;
}

export interface QuizAnswer {
  questionId: string;
  answer: string;
  isCorrect?: boolean;
  awardedPoints?: number;
  aiFeedback?: string;
  rubric?: string;
}

export interface QuizRecord {
  id: string;
  ownerId: string;
  title: string;
  courseId?: string;
  courseTitle?: string;
  mode: 'practice' | 'formal';
  difficulty: 'easy' | 'medium' | 'hard';
  durationMin?: number;
  questions: QuizQuestion[];
  answers: QuizAnswer[];
  score?: number;
  totalPoints?: number;
  status: 'in_progress' | 'completed';
  feedback?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudyTask {
  id: string;
  ownerId: string;
  title: string;
  courseId?: string;
  courseTitle?: string;
  kind: 'study' | 'lecture' | 'review' | 'exam' | 'assignment';
  priority: 'low' | 'medium' | 'high';
  dueDate: string;
  timeLabel?: string;
  durationMin?: number;
  completed: boolean;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type LibraryCategory = 'book' | 'pdf' | 'lecture' | 'summary' | 'research' | 'image' | 'audio' | 'note';

export interface LibraryItem {
  id: string;
  ownerId: string;
  title: string;
  category: LibraryCategory;
  folder?: string;
  courseId?: string;
  courseTitle?: string;
  favorite: boolean;
  contentPreview?: string;
  fileSizeLabel?: string;
  mimeType?: string;
  pageCount?: number;
  tags?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AtharSession {
  id: string;
  ownerId: string;
  title: string;
  mode: AtharRole;
  style?: ExplanationStyle;
  facultyName?: string;
  courseTitle?: string;
  messagesCount?: number;
  lastSummary?: string;
  pinned?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedTool {
  id: string;
  ownerId: string;
  title: string;
  kind: string;
  prompt?: string;
  content: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AtharMemory {
  ownerId: string;
  completedLessons: string[];
  weakTopics: string[];
  strengths: string[];
  lastStoppedTopic: string;
  preferredStyle: string;
  studyHoursTotal: number;
  updatedAt?: unknown;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  authorFaculty?: string;
  kind: 'post' | 'question' | 'resource';
  title?: string;
  body: string;
  attachmentLabel?: string;
  likesCount: number;
  commentsCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommunityComment {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt?: unknown;
}

export interface StudyGroup {
  id: string;
  creatorId: string;
  creatorName?: string;
  name: string;
  faculty?: string;
  courseTitle?: string;
  description?: string;
  membersCount: number;
  nextSession?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ContentReport {
  id: string;
  reporterId: string;
  targetType: 'post' | 'comment' | 'group';
  targetId: string;
  reason: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WhiteboardCommand {
  id?: string;
  type: 'title' | 'text' | 'bullet' | 'equation' | 'arrow' | 'rect' | 'circle' | 'triangle' | 'table' | 'staff' | 'pie' | 'cell';
  content: string;
  color?: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
}

export interface CustomFeatureItem {
  id: string;
  labelAr: string;
  labelEn: string;
  description?: string;
  url?: string;
  content?: string;
  enabled: boolean;
}

export interface CustomDashboardCard {
  id: string;
  titleAr: string;
  titleEn: string;
  body: string;
  ctaLabel?: string;
  url?: string;
  enabled: boolean;
}

export type AccentTheme = 'teal' | 'violet' | 'blue' | 'amber' | 'rose';

export interface SiteConfig {
  id: string;
  brandTitleAr?: string;
  brandTitleEn?: string;
  heroTitleAr?: string;
  heroTitleEn?: string;
  heroSubtitleAr?: string;
  heroSubtitleEn?: string;
  heroCtaAr?: string;
  heroCtaEn?: string;
  atharWelcomeAr?: string;
  atharWelcomeEn?: string;
  atharExtraInstruction?: string;
  footerQuoteAr?: string;
  footerQuoteEn?: string;
  announcementEnabled?: boolean;
  announcementText?: string;
  announcementTone?: 'amber' | 'teal' | 'red' | 'violet';
  announcementUrl?: string;
  maintenanceEnabled?: boolean;
  maintenanceMessageAr?: string;
  maintenanceMessageEn?: string;
  accentTheme?: AccentTheme;
  showFloatingAtharOrb?: boolean;
  showTopSearch?: boolean;
  showNotificationsBell?: boolean;
  showLanguageToggle?: boolean;
  showThemeToggle?: boolean;
  showDashboardFaculties?: boolean;
  showDashboardQuickAccess?: boolean;
  showDashboardTasks?: boolean;
  supportEmail?: string;
  whatsappUrl?: string;
  telegramUrl?: string;
  youtubeUrl?: string;
  disabledFeatures?: string[];
  hiddenFaculties?: string[];
  navLabels?: Record<string, string>;
  textOverrides?: Record<string, string>;
  customFeatures?: CustomFeatureItem[];
  customDashboardCards?: CustomDashboardCard[];
  updatedAt?: unknown;
}

export interface WebSource {
  url: string;
  title?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'athar';
  text: string;
  followUpQuestion?: string;
  sourceNote?: string;
  sources?: WebSource[];
  whiteboardCommands?: WhiteboardCommand[];
  feedback?: 'up' | 'down' | null;
  attachmentName?: string;
  timestamp: number;
}
