import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
  orderBy,
} from 'firebase/firestore';
import { db, handleFirestoreError, makeSafeId, OperationType } from './firebase';
import type {
  UserProfile,
  Faculty,
  Course,
  Lecture,
  QuizRecord,
  StudyTask,
  LibraryItem,
  AtharSession,
  SavedTool,
  AtharMemory,
  CommunityPost,
  CommunityComment,
  StudyGroup,
  ContentReport,
  ChatMessage,
  WhiteboardCommand,
  SiteConfig,
} from '../types/edrak';

// ---- Profiles ----
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createUserProfile(profile: Omit<UserProfile, 'createdAt' | 'updatedAt'>): Promise<void> {
  const path = `users/${profile.uid}`;
  try {
    await setDoc(doc(db, 'users', profile.uid), {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(uid: string, patch: Partial<UserProfile>): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---- Dynamic Faculties ----
export async function listFaculties(): Promise<Faculty[]> {
  const path = 'faculties';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => ({ ...(d.data() as Faculty), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveFaculty(faculty: Faculty, isNew: boolean): Promise<void> {
  const path = `faculties/${faculty.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'faculties', faculty.id), {
        ...faculty,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'faculties', faculty.id), {
        nameAr: faculty.nameAr,
        nameEn: faculty.nameEn,
        descriptionAr: faculty.descriptionAr,
        descriptionEn: faculty.descriptionEn,
        accent: faculty.accent,
        iconKey: faculty.iconKey,
        departments: faculty.departments,
        defaultCourses: faculty.defaultCourses,
        tools: faculty.tools,
        references: faculty.references,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteFaculty(facultyId: string): Promise<void> {
  const path = `faculties/${facultyId}`;
  try {
    await deleteDoc(doc(db, 'faculties', facultyId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---- Generic Owner-Scoped Subcollection Helpers ----
async function listOwned<T extends { id: string }>(uid: string, sub: string, maxItems = 100): Promise<T[]> {
  const path = `users/${uid}/${sub}`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<T, 'id'>), id: d.id } as T));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

async function createOwned<T extends Record<string, unknown>>(uid: string, sub: string, prefix: string, data: T): Promise<string> {
  const id = makeSafeId(prefix);
  const path = `users/${uid}/${sub}/${id}`;
  try {
    await setDoc(doc(db, `users/${uid}/${sub}`, id), {
      ...data,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

async function updateOwned(uid: string, sub: string, id: string, patch: Record<string, unknown>): Promise<void> {
  const path = `users/${uid}/${sub}/${id}`;
  try {
    await updateDoc(doc(db, `users/${uid}/${sub}`, id), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

async function removeOwned(uid: string, sub: string, id: string): Promise<void> {
  const path = `users/${uid}/${sub}/${id}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/${sub}`, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Courses
export const listCourses = (uid: string) => listOwned<Course>(uid, 'courses', 60);
export const createCourse = (uid: string, data: Omit<Course, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) =>
  createOwned(uid, 'courses', 'crs', data as unknown as Record<string, unknown>);
export const updateCourse = (uid: string, id: string, patch: Partial<Course>) =>
  updateOwned(uid, 'courses', id, patch as Record<string, unknown>);
export const deleteCourse = (uid: string, id: string) => removeOwned(uid, 'courses', id);

// Lectures
export const listLectures = (uid: string) => listOwned<Lecture>(uid, 'lectures', 100);
export const createLecture = (uid: string, data: Omit<Lecture, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) =>
  createOwned(uid, 'lectures', 'lec', data as unknown as Record<string, unknown>);
export const updateLecture = (uid: string, id: string, patch: Partial<Lecture>) =>
  updateOwned(uid, 'lectures', id, patch as Record<string, unknown>);
export const deleteLecture = (uid: string, id: string) => removeOwned(uid, 'lectures', id);

// Quizzes
export const listQuizzes = (uid: string) => listOwned<QuizRecord>(uid, 'quizzes', 80);
export const createQuiz = (uid: string, data: Omit<QuizRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) =>
  createOwned(uid, 'quizzes', 'qz', data as unknown as Record<string, unknown>);
export const updateQuiz = (uid: string, id: string, patch: Partial<QuizRecord>) =>
  updateOwned(uid, 'quizzes', id, patch as Record<string, unknown>);
export const deleteQuiz = (uid: string, id: string) => removeOwned(uid, 'quizzes', id);

// Study Tasks
export const listStudyTasks = (uid: string) => listOwned<StudyTask>(uid, 'studyTasks', 120);
export const createStudyTask = (uid: string, data: Omit<StudyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) =>
  createOwned(uid, 'studyTasks', 'tsk', data as unknown as Record<string, unknown>);
export const updateStudyTask = (uid: string, id: string, patch: Partial<StudyTask>) =>
  updateOwned(uid, 'studyTasks', id, patch as Record<string, unknown>);
export const deleteStudyTask = (uid: string, id: string) => removeOwned(uid, 'studyTasks', id);

// Smart Library
export const listLibraryItems = (uid: string) => listOwned<LibraryItem>(uid, 'libraryItems', 120);
export const createLibraryItem = (uid: string, data: Omit<LibraryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) =>
  createOwned(uid, 'libraryItems', 'lib', data as unknown as Record<string, unknown>);
export const updateLibraryItem = (uid: string, id: string, patch: Partial<LibraryItem>) =>
  updateOwned(uid, 'libraryItems', id, patch as Record<string, unknown>);
export const deleteLibraryItem = (uid: string, id: string) => removeOwned(uid, 'libraryItems', id);

// ATHAR Sessions & Persistent Messages (ChatGPT-style database)
export const listAtharSessions = async (uid: string): Promise<AtharSession[]> => {
  const path = `users/${uid}/atharSessions`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<AtharSession, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
};
export const createAtharSession = (uid: string, data: Omit<AtharSession, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) =>
  createOwned(uid, 'atharSessions', 'ath', data as unknown as Record<string, unknown>);
export const updateAtharSession = (uid: string, id: string, patch: Partial<AtharSession>) =>
  updateOwned(uid, 'atharSessions', id, patch as Record<string, unknown>);
export const deleteAtharSession = (uid: string, id: string) => removeOwned(uid, 'atharSessions', id);

export async function listAtharMessages(uid: string, sessionId: string): Promise<ChatMessage[]> {
  const path = `users/${uid}/atharSessions/${sessionId}/messages`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        const tsObj = raw.createdAt as { toMillis?: () => number } | undefined;
        const timestamp = tsObj?.toMillis?.() ?? Number(raw.timestamp || Date.now());
        return {
          id: d.id,
          role: raw.role === 'user' ? 'user' : 'athar',
          text: String(raw.text || ''),
          followUpQuestion: typeof raw.followUpQuestion === 'string' ? raw.followUpQuestion : undefined,
          sourceNote: typeof raw.sourceNote === 'string' ? raw.sourceNote : undefined,
          attachmentName: typeof raw.attachmentName === 'string' ? raw.attachmentName : undefined,
          sources: Array.isArray(raw.sources) ? (raw.sources as Array<{ url: string; title?: string }>) : undefined,
          whiteboardCommands: Array.isArray(raw.whiteboardCommands)
            ? (raw.whiteboardCommands as WhiteboardCommand[])
            : undefined,
          feedback: raw.feedback === 'up' || raw.feedback === 'down' ? raw.feedback : undefined,
          timestamp,
        } as ChatMessage;
      })
      .sort((a, b) => a.timestamp - b.timestamp);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveAtharMessage(
  uid: string,
  sessionId: string,
  msg: {
    id?: string;
    role: 'user' | 'athar';
    text: string;
    followUpQuestion?: string;
    sourceNote?: string;
    attachmentName?: string;
    sources?: Array<{ url: string; title?: string }>;
    whiteboardCommands?: WhiteboardCommand[];
  }
): Promise<string> {
  const safeMsgId = msg.id && /^[a-zA-Z0-9_-]{1,120}$/.test(msg.id) ? msg.id : makeSafeId('msg');
  const path = `users/${uid}/atharSessions/${sessionId}/messages/${safeMsgId}`;
  const payload: Record<string, unknown> = {
    ownerId: uid,
    role: msg.role,
    text: String(msg.text || '').slice(0, 23500),
    createdAt: serverTimestamp(),
  };
  if (msg.followUpQuestion) payload.followUpQuestion = msg.followUpQuestion.slice(0, 580);
  if (msg.sourceNote) payload.sourceNote = msg.sourceNote.slice(0, 580);
  if (msg.attachmentName) payload.attachmentName = msg.attachmentName.slice(0, 180);
  if (Array.isArray(msg.sources) && msg.sources.length > 0) {
    payload.sources = msg.sources.slice(0, 20).map((s) => ({
      url: String(s.url || '').slice(0, 500),
      title: String(s.title || '').slice(0, 180),
    }));
  }
  if (Array.isArray(msg.whiteboardCommands) && msg.whiteboardCommands.length > 0) {
    payload.whiteboardCommands = msg.whiteboardCommands.slice(0, 28);
  }
  try {
    await setDoc(doc(db, `users/${uid}/atharSessions/${sessionId}/messages`, safeMsgId), payload);
    return safeMsgId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateAtharMessageFeedback(
  uid: string,
  sessionId: string,
  messageId: string,
  feedback: 'up' | 'down' | null
): Promise<void> {
  const path = `users/${uid}/atharSessions/${sessionId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, `users/${uid}/atharSessions/${sessionId}/messages`, messageId), {
      feedback,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// Saved Smart Builder Tools
export const listSavedTools = (uid: string) => listOwned<SavedTool>(uid, 'savedTools', 60);
export const createSavedTool = (uid: string, data: Omit<SavedTool, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) =>
  createOwned(uid, 'savedTools', 'tl', data as unknown as Record<string, unknown>);
export const deleteSavedTool = (uid: string, id: string) => removeOwned(uid, 'savedTools', id);

// ATHAR Educational Memory
export async function getAtharMemory(uid: string): Promise<AtharMemory | null> {
  const path = `users/${uid}/memory/main`;
  try {
    const snap = await getDoc(doc(db, `users/${uid}/memory`, 'main'));
    return snap.exists() ? (snap.data() as AtharMemory) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveAtharMemory(uid: string, data: Omit<AtharMemory, 'ownerId' | 'updatedAt'>): Promise<void> {
  const path = `users/${uid}/memory/main`;
  try {
    await setDoc(doc(db, `users/${uid}/memory`, 'main'), {
      ownerId: uid,
      completedLessons: data.completedLessons.slice(0, 100),
      weakTopics: data.weakTopics.slice(0, 50),
      strengths: data.strengths.slice(0, 50),
      lastStoppedTopic: (data.lastStoppedTopic || '').slice(0, 300),
      preferredStyle: (data.preferredStyle || 'step-by-step').slice(0, 80),
      studyHoursTotal: data.studyHoursTotal || 0,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function clearAtharMemory(uid: string): Promise<void> {
  await removeOwned(uid, 'memory', 'main');
}

// ---- Community Posts & Comments ----
export async function listCommunityPosts(): Promise<CommunityPost[]> {
  const path = 'communityPosts';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<CommunityPost, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createCommunityPost(data: {
  authorId: string;
  authorName: string;
  authorFaculty?: string;
  kind: 'post' | 'question' | 'resource';
  title?: string;
  body: string;
  attachmentLabel?: string;
}): Promise<string> {
  const id = makeSafeId('post');
  const path = `communityPosts/${id}`;
  try {
    await setDoc(doc(db, 'communityPosts', id), {
      ...data,
      likesCount: 0,
      commentsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleLikePost(postId: string, nextCount: number): Promise<void> {
  const path = `communityPosts/${postId}`;
  try {
    await updateDoc(doc(db, 'communityPosts', postId), {
      likesCount: Math.max(0, nextCount),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCommunityPost(postId: string): Promise<void> {
  const path = `communityPosts/${postId}`;
  try {
    await deleteDoc(doc(db, 'communityPosts', postId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listComments(postId: string): Promise<CommunityComment[]> {
  const path = `communityPosts/${postId}/comments`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<CommunityComment, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addComment(postId: string, authorId: string, authorName: string, body: string, currentCount: number): Promise<void> {
  const id = makeSafeId('cmt');
  const path = `communityPosts/${postId}/comments/${id}`;
  try {
    await setDoc(doc(db, `communityPosts/${postId}/comments`, id), {
      authorId,
      authorName,
      body: body.slice(0, 1500),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'communityPosts', postId), {
      commentsCount: currentCount + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ---- Study Groups ----
export async function listStudyGroups(): Promise<StudyGroup[]> {
  const path = 'studyGroups';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => ({ ...(d.data() as Omit<StudyGroup, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createStudyGroup(data: {
  creatorId: string;
  creatorName: string;
  name: string;
  faculty?: string;
  courseTitle?: string;
  description?: string;
  nextSession?: string;
}): Promise<string> {
  const id = makeSafeId('grp');
  const path = `studyGroups/${id}`;
  try {
    await setDoc(doc(db, 'studyGroups', id), {
      ...data,
      membersCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function joinStudyGroup(groupId: string, nextCount: number): Promise<void> {
  const path = `studyGroups/${groupId}`;
  try {
    await updateDoc(doc(db, 'studyGroups', groupId), {
      membersCount: Math.max(1, nextCount),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---- Content Reports & Admin ----
export async function createContentReport(data: {
  reporterId: string;
  targetType: 'post' | 'comment' | 'group';
  targetId: string;
  reason: string;
}): Promise<void> {
  const id = makeSafeId('rpt');
  const path = `reports/${id}`;
  try {
    await setDoc(doc(db, 'reports', id), {
      ...data,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listReports(): Promise<ContentReport[]> {
  const path = 'reports';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => ({ ...(d.data() as Omit<ContentReport, 'id'>), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateReportStatus(reportId: string, status: 'open' | 'reviewed' | 'resolved'): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listAllUsersAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ---- Site Config (Owner / Admin No-Code CMS & Feature Flags) ----
export async function getSiteConfig(): Promise<SiteConfig | null> {
  const path = 'siteConfig/main';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'main'));
    return snap.exists() ? (snap.data() as SiteConfig) : null;
  } catch {
    return null;
  }
}

export async function saveSiteConfig(config: Omit<SiteConfig, 'id' | 'updatedAt'>): Promise<void> {
  const path = 'siteConfig/main';
  try {
    await setDoc(doc(db, 'siteConfig', 'main'), {
      ...config,
      id: 'main',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteSiteConfig(): Promise<void> {
  const path = 'siteConfig/main';
  try {
    await deleteDoc(doc(db, 'siteConfig', 'main'));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function deleteStudyGroup(groupId: string): Promise<void> {
  const path = `studyGroups/${groupId}`;
  try {
    await deleteDoc(doc(db, 'studyGroups', groupId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function deleteContentReport(reportId: string): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'reports', reportId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function adminUpdateUserRole(uid: string, role: 'student' | 'admin'): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminDeleteUserProfile(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
