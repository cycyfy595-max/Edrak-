import React, { useState } from 'react';
import { Users, Heart, MessageCircle, Flag, Plus, Send, Trash2 } from 'lucide-react';
import { listComments, addComment, createContentReport } from '../lib/db';
import type { CommunityComment, CommunityPost, Language, StudyGroup, UserProfile } from '../types/edrak';

interface CommunityPageProps {
  language: Language;
  profile: UserProfile;
  posts: CommunityPost[];
  groups: StudyGroup[];
  onCreatePost: (data: { kind: 'post' | 'question' | 'resource'; title: string; body: string; attachmentLabel: string }) => Promise<void>;
  onLikePost: (post: CommunityPost) => Promise<void>;
  onDeletePost: (id: string) => Promise<void>;
  onCreateGroup: (data: { name: string; courseTitle: string; description: string; nextSession: string }) => Promise<void>;
  onJoinGroup: (group: StudyGroup) => Promise<void>;
  onRefresh: () => Promise<void>;
}

export function CommunityPage({
  language,
  profile,
  posts,
  groups,
  onCreatePost,
  onLikePost,
  onDeletePost,
  onCreateGroup,
  onJoinGroup,
  onRefresh,
}: CommunityPageProps) {
  const isAr = language === 'ar';
  const [tab, setTab] = useState<'feed' | 'groups'>('feed');
  const [kind, setKind] = useState<'post' | 'question' | 'resource'>('post');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [attachmentLabel, setAttachmentLabel] = useState('');

  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [commentText, setCommentText] = useState('');

  const [grpName, setGrpName] = useState('');
  const [grpCourse, setGrpCourse] = useState('');
  const [grpDesc, setGrpDesc] = useState('');
  const [grpSession, setGrpSession] = useState('');
  const [reportNotice, setReportNotice] = useState('');

  const submitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    await onCreatePost({ kind, title: title.trim(), body: body.trim(), attachmentLabel: attachmentLabel.trim() });
    setTitle('');
    setBody('');
    setAttachmentLabel('');
  };

  const toggleComments = async (postId: string) => {
    if (openCommentsId === postId) {
      setOpenCommentsId(null);
      return;
    }
    setOpenCommentsId(postId);
    const list = await listComments(postId);
    setComments(list);
  };

  const submitComment = async (post: CommunityPost) => {
    if (!commentText.trim()) return;
    await addComment(post.id, profile.uid, profile.displayName, commentText.trim(), post.commentsCount);
    setCommentText('');
    setComments(await listComments(post.id));
    await onRefresh();
  };

  const reportPost = async (postId: string) => {
    await createContentReport({
      reporterId: profile.uid,
      targetType: 'post',
      targetId: postId,
      reason: isAr ? 'بلاغ من طالب لمراجعة المحتوى' : 'Student content review flag',
    });
    setReportNotice(isAr ? 'تم إرسال البلاغ للإدارة بنجاح.' : 'Report submitted to admins.');
    setTimeout(() => setReportNotice(''), 3000);
  };

  const submitGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grpName.trim()) return;
    await onCreateGroup({ name: grpName.trim(), courseTitle: grpCourse.trim(), description: grpDesc.trim(), nextSession: grpSession.trim() });
    setGrpName('');
    setGrpCourse('');
    setGrpDesc('');
    setGrpSession('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{isAr ? 'مجتمع إدراك التعليمي' : 'EDRAK Learning Community'}</h1>
          <p className="text-xs text-slate-400 mt-1">{isAr ? 'شارك الأسئلة والملخصات وانضم لمجموعات المذاكرة حسب كليتك.' : 'Share Q&A, resources, and join study groups.'}</p>
        </div>
        <div className="flex gap-1 p-1 rounded-xl bg-black/30 border border-white/10">
          <button onClick={() => setTab('feed')} className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${tab === 'feed' ? 'bg-violet-500/25 text-violet-200' : 'text-slate-400'}`}>
            {isAr ? 'المنشورات والأسئلة' : 'Feed'}
          </button>
          <button onClick={() => setTab('groups')} className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${tab === 'groups' ? 'bg-violet-500/25 text-violet-200' : 'text-slate-400'}`}>
            {isAr ? 'مجموعات المذاكرة' : 'Study Groups'}
          </button>
        </div>
      </div>

      {reportNotice && <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs text-emerald-200">{reportNotice}</div>}

      {tab === 'feed' ? (
        <div className="space-y-4">
          <form onSubmit={submitPost} className="edrak-glass rounded-2xl p-5 space-y-3">
            <div className="flex gap-2">
              {(['post', 'question', 'resource'] as const).map((k) => (
                <button key={k} type="button" onClick={() => setKind(k)} className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${kind === k ? 'bg-[#14f1c6]/20 text-[#14f1c6]' : 'bg-white/5 text-slate-400'}`}>
                  {k === 'post' ? (isAr ? 'منشور' : 'Post') : k === 'question' ? (isAr ? 'سؤال' : 'Question') : (isAr ? 'ملخص/ملف' : 'Resource')}
                </button>
              ))}
            </div>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={isAr ? 'عنوان مختصر (اختياري)' : 'Title (optional)'} className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2 text-sm outline-none" />
            <textarea rows={3} required value={body} onChange={(e) => setBody(e.target.value)} placeholder={isAr ? 'شارك فكرة أو سؤالًا دراسيًا مع زملائك...' : 'Share a study insight or question...'} className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm outline-none" />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input value={attachmentLabel} onChange={(e) => setAttachmentLabel(e.target.value)} placeholder={isAr ? 'اسم مرجع أو ملف مرفق (اختياري)' : 'Reference label (optional)'} className="flex-1 min-w-[200px] bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none" />
              <button type="submit" className="edrak-btn-primary px-6 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Send className="w-3.5 h-3.5" />
                {isAr ? 'نشر' : 'Publish'}
              </button>
            </div>
          </form>

          {posts.map((post) => (
            <div key={post.id} className="edrak-glass rounded-2xl p-5 space-y-3">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <div className="text-xs font-bold text-white">{post.authorName}</div>
                  <div className="text-[11px] text-slate-400">{post.authorFaculty || (isAr ? 'طالب إدراك' : 'Student')} · {post.kind}</div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => reportPost(post.id)} className="p-1.5 text-slate-500 hover:text-amber-400 cursor-pointer" title={isAr ? 'إبلاغ' : 'Report'}><Flag className="w-3.5 h-3.5" /></button>
                  {post.authorId === profile.uid && (
                    <button onClick={() => onDeletePost(post.id)} className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer" title={isAr ? 'حذف' : 'Delete'}><Trash2 className="w-3.5 h-3.5" /></button>
                  )}
                </div>
              </div>
              {post.title && <h3 className="font-bold text-base">{post.title}</h3>}
              <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">{post.body}</p>
              {post.attachmentLabel && <div className="text-xs text-[#5eead4]">{post.attachmentLabel}</div>}
              <div className="flex items-center gap-4 pt-2 border-t border-white/10 text-xs text-slate-400">
                <button onClick={() => onLikePost(post)} className="inline-flex items-center gap-1.5 hover:text-rose-400 cursor-pointer tabular-nums">
                  <Heart className="w-4 h-4" />
                  {post.likesCount}
                </button>
                <button onClick={() => toggleComments(post.id)} className="inline-flex items-center gap-1.5 hover:text-[#14f1c6] cursor-pointer tabular-nums">
                  <MessageCircle className="w-4 h-4" />
                  {post.commentsCount}
                </button>
              </div>
              {openCommentsId === post.id && (
                <div className="pt-3 space-y-2.5 border-t border-white/5">
                  {comments.map((c) => (
                    <div key={c.id} className="p-2.5 rounded-xl bg-white/[0.03] text-xs">
                      <span className="font-bold text-[#5eead4]">{c.authorName}: </span>
                      <span className="text-slate-200">{c.body}</span>
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <input value={commentText} onChange={(e) => setCommentText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submitComment(post)} placeholder={isAr ? 'أكتب تعليقًا...' : 'Write a comment...'} className="flex-1 bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none" />
                    <button onClick={() => submitComment(post)} className="edrak-btn-primary px-3 rounded-xl cursor-pointer"><Send className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <form onSubmit={submitGroup} className="edrak-glass rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
            <input required value={grpName} onChange={(e) => setGrpName(e.target.value)} placeholder={isAr ? 'اسم المجموعة الدراسية' : 'Group name'} className="bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm outline-none" />
            <input value={grpCourse} onChange={(e) => setGrpCourse(e.target.value)} placeholder={isAr ? 'المادة' : 'Course'} className="bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm outline-none" />
            <input value={grpSession} onChange={(e) => setGrpSession(e.target.value)} placeholder={isAr ? 'موعد الجلسة القادمة' : 'Next session time'} className="bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm outline-none" />
            <input value={grpDesc} onChange={(e) => setGrpDesc(e.target.value)} placeholder={isAr ? 'وصف مختصر للمجموعة' : 'Short description'} className="bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm outline-none" />
            <button type="submit" className="md:col-span-2 edrak-btn-primary py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" />
              {isAr ? 'إنشاء مجموعة مذاكرة' : 'Create Study Group'}
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {groups.map((g) => (
              <div key={g.id} className="edrak-glass rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between text-xs text-violet-300">
                  <span className="inline-flex items-center gap-1"><Users className="w-4 h-4" /> {g.membersCount}</span>
                  <span>{g.faculty || 'EDRAK'}</span>
                </div>
                <h3 className="font-bold text-base">{g.name}</h3>
                {g.courseTitle && <div className="text-xs text-[#5eead4]">{g.courseTitle}</div>}
                {g.description && <p className="text-xs text-slate-400">{g.description}</p>}
                {g.nextSession && <div className="text-[11px] text-amber-300">{isAr ? 'الجلسة القادمة:' : 'Next:'} {g.nextSession}</div>}
                <button onClick={() => onJoinGroup(g)} className="w-full py-2 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 text-xs font-semibold text-violet-200 cursor-pointer">
                  {isAr ? 'انضمام للمجموعة' : 'Join Group'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
