/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, ArrowRight, Loader2, RefreshCcw, Moon, Compass, 
  Clock, Bookmark, BookOpen, ChevronLeft, CheckCircle2, HelpCircle, CircleDashed, XCircle
} from 'lucide-react';
import { GoogleGenAI, Type } from '@google/genai';

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const RECOMMENDED_QUESTIONS = [
  "我是否适合换工作？",
  "这段关系会如何发展？",
  "现在适合做这个决定吗？",
  "近期的财运如何？"
];

// --- Types ---

interface ReadingResult {
  conclusion: string;
  hexagramName: string;
  hexagramMeaning: string;
  shortTerm: string;
  midTerm: string;
  advice: string;
}

interface RecordItem {
  id: string;
  date: string;
  question: string;
  result: ReadingResult;
  status: 'unverified' | 'verified' | 'uncertain' | 'failed';
}

// --- Mock Data ---

const MOCK_RECORDS: RecordItem[] = [
  {
    id: '1',
    date: '3月15日 14:30',
    question: '我今年适合换城市发展吗？',
    result: {
      conclusion: '动则生变，变则通达',
      hexagramName: '水雷屯',
      hexagramMeaning: '万物始生，充满艰难，但也孕育着无限希望。',
      shortTerm: '初期会有诸多不适与阻力，需咬牙坚持。',
      midTerm: '扎根之后，将迎来广阔的发展空间。',
      advice: '不要害怕未知的困难，勇敢迈出第一步。准备好迎接挑战，你的适应能力比你想象的更强。'
    },
    status: 'verified'
  },
  {
    id: '2',
    date: '3月12日 09:15',
    question: '这个项目能顺利推进吗？',
    result: {
      conclusion: '和气生财，需防内耗',
      hexagramName: '天火同人',
      hexagramMeaning: '上下和同，志同道合，利于合作。',
      shortTerm: '团队沟通顺畅，初期进展迅速。',
      midTerm: '需注意利益分配，避免后期产生分歧。',
      advice: '多倾听团队成员的意见，保持信息透明。只要大家心往一处想，就没有克服不了的困难。'
    },
    status: 'unverified'
  }
];

// --- Reusable Components ---

const Card = ({ children, className = "", delay = 0 }: { children: React.ReactNode, className?: string, delay?: number }) => (
  <motion.div
    variants={{
      hidden: { opacity: 0, y: 30 },
      show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } }
    }}
    className={`relative group ${className}`}
  >
    <div className="absolute -inset-[1px] bg-gradient-to-b from-amber-500/20 via-purple-900/20 to-transparent rounded-3xl opacity-40 group-hover:opacity-60 transition duration-700 pointer-events-none"></div>
    <div className="relative bg-[#0A0A0C]/80 backdrop-blur-2xl border border-white/5 rounded-3xl p-7 shadow-[0_8px_32px_rgba(0,0,0,0.6)]">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-500/20 to-transparent"></div>
      {children}
    </div>
  </motion.div>
);

const ActionButton = ({ 
  icon: Icon, 
  label, 
  onClick, 
  primary = false,
  disabled = false
}: { 
  icon: React.ElementType, 
  label: string, 
  onClick: () => void,
  primary?: boolean,
  disabled?: boolean
}) => (
  <motion.button
    whileHover={disabled ? {} : { scale: 1.02, filter: "brightness(1.1)" }}
    whileTap={disabled ? {} : { scale: 0.98 }}
    onClick={onClick}
    disabled={disabled}
    className={`w-full flex items-center justify-center gap-2 py-4 rounded-2xl font-medium tracking-widest transition-all duration-300 ${
      disabled 
        ? 'bg-[#0A0A0C] text-zinc-600 border border-white/5 cursor-not-allowed'
        : primary 
          ? 'bg-gradient-to-r from-[#2A0845] to-[#1A0B2E] text-amber-300 shadow-[0_0_20px_rgba(88,28,135,0.4)] border border-amber-500/30 hover:shadow-[0_0_30px_rgba(217,119,6,0.2)] hover:border-amber-400/50' 
          : 'bg-[#0A0A0C] text-amber-100/70 border border-white/10 hover:bg-white/5 hover:text-amber-100 hover:border-amber-500/30 shadow-lg'
    }`}
  >
    <Icon className="w-4 h-4" />
    <span>{label}</span>
  </motion.button>
);

const StatusTag = ({ status, onClick }: { status: RecordItem['status'], onClick?: (e: React.MouseEvent) => void }) => {
  const config = {
    unverified: { label: '未验证', color: 'text-zinc-500 bg-zinc-500/5 border-zinc-500/20 hover:bg-zinc-500/10', icon: CircleDashed },
    verified: { label: '已验证', color: 'text-emerald-400/90 bg-emerald-500/5 border-emerald-500/20 hover:bg-emerald-500/10', icon: CheckCircle2 },
    uncertain: { label: '不确定', color: 'text-amber-400/90 bg-amber-500/5 border-amber-500/20 hover:bg-amber-500/10', icon: HelpCircle },
    failed: { label: '未应验', color: 'text-rose-400/90 bg-rose-500/5 border-rose-500/20 hover:bg-rose-500/10', icon: XCircle },
  };
  const { label, color, icon: Icon } = config[status];
  
  return (
    <button 
      onClick={onClick}
      disabled={!onClick}
      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] tracking-widest transition-colors ${color} ${!onClick && 'cursor-default'}`}
    >
      <Icon className="w-3 h-3" />
      {label}
    </button>
  );
};

// --- Main App ---

export default function App() {
  const [view, setView] = useState<'home' | 'loading' | 'result' | 'history'>('home');
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<ReadingResult | null>(null);
  
  // History State
  const [records, setRecords] = useState<RecordItem[]>(MOCK_RECORDS);
  const [currentRecordId, setCurrentRecordId] = useState<string | null>(null);

  const handleAsk = async (q: string = question) => {
    if (!q.trim()) return;
    
    setQuestion(q);
    setCurrentRecordId(null);
    setView('loading');
    
    try {
      const minLoadingTime = new Promise(resolve => setTimeout(resolve, 2000));
      
      const aiRequest = ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        contents: `你是一个精通《易经》（周易）的国学大师和心理咨询师。
用户向你求问：“${q}”
请你以周易的智慧为基础，结合现代心理学，给出一个富有东方神秘感、深刻且具有指导意义的解答。
请务必以严格的JSON格式返回，不要包含其他多余文本。`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              conclusion: { type: Type.STRING, description: "一句总结，直击要害，字数在15字以内" },
              hexagramName: { type: Type.STRING, description: "卦象名称，例如：地天泰" },
              hexagramMeaning: { type: Type.STRING, description: "卦象的核心含义解析，约50字" },
              shortTerm: { type: Type.STRING, description: "短期内的趋势判断，约30字" },
              midTerm: { type: Type.STRING, description: "中长期的趋势判断，约30字" },
              advice: { type: Type.STRING, description: "直白、口语化的行动建议，让用户觉得被说中、被治愈，约80字" }
            },
            required: ["conclusion", "hexagramName", "hexagramMeaning", "shortTerm", "midTerm", "advice"]
          }
        }
      });

      const [response] = await Promise.all([aiRequest, minLoadingTime]);
      
      const data = JSON.parse(response.text || '{}') as ReadingResult;
      setResult(data);
      setView('result');
    } catch (error) {
      console.error("Error generating reading:", error);
      setResult({
        conclusion: "天机受阻，迷雾重重",
        hexagramName: "未济卦",
        hexagramMeaning: "事物尚未完成，一切皆有变数。此时不宜强求，需静待时机。",
        shortTerm: "近期会有一些小波折，计划可能被打乱。",
        midTerm: "保持耐心，转机将在不经意间出现。",
        advice: "深呼吸，不要被眼前的焦虑困住。现在的停滞是为了让你看清真正的方向，顺其自然就好。"
      });
      setView('result');
    }
  };

  const handleSaveRecord = () => {
    if (!result || currentRecordId) return;
    
    const newRecord: RecordItem = {
      id: Date.now().toString(),
      date: new Date().toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      question,
      result,
      status: 'unverified'
    };
    
    setRecords([newRecord, ...records]);
    setCurrentRecordId(newRecord.id);
  };

  const setRecordStatus = (id: string, status: RecordItem['status']) => {
    setRecords(records.map(r => r.id === id ? { ...r, status } : r));
  };

  const viewRecord = (record: RecordItem) => {
    setQuestion(record.question);
    setResult(record.result);
    setCurrentRecordId(record.id);
    setView('result');
  };

  const reset = () => {
    setQuestion('');
    setResult(null);
    setCurrentRecordId(null);
    setView('home');
  };

  const goBack = () => {
    if (view === 'result') {
      if (currentRecordId) {
        setView('history');
      } else {
        setView('home');
      }
    } else if (view === 'history') {
      setView('home');
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.15 }
    }
  };

  const currentRecord = currentRecordId ? records.find(r => r.id === currentRecordId) : null;

  return (
    <div className="min-h-screen bg-[#030305] text-zinc-200 font-sans selection:bg-amber-500/30 flex justify-center overflow-hidden">
      <div className="w-full max-w-md relative min-h-screen flex flex-col">
        {/* Background Effects */}
        <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-[#1A0B2E]/40 via-[#2A0845]/10 to-transparent pointer-events-none" />
        <div className="absolute -top-32 -right-32 w-96 h-96 bg-purple-900/20 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute top-40 -left-32 w-80 h-80 bg-amber-700/10 rounded-full blur-[100px] pointer-events-none" />

        <AnimatePresence mode="wait">
          {view === 'home' && (
            <motion.div 
              key="home"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="flex-1 flex flex-col px-6 pt-20 pb-8 relative z-10"
            >
              {/* Top Right History Button */}
              <button 
                onClick={() => setView('history')}
                className="absolute top-6 right-6 p-2 rounded-full bg-[#0A0A0C] border border-white/10 hover:bg-white/5 transition-colors text-amber-200/80 hover:text-amber-200 shadow-lg"
              >
                <BookOpen className="w-5 h-5" />
              </button>

              {/* Header */}
              <div className="text-center mb-10">
                <motion.div 
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.2, duration: 0.8 }}
                  className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-[#2A0845] to-[#0A0A0C] border border-amber-500/20 mb-6 shadow-[0_0_30px_rgba(217,119,6,0.15)] relative"
                >
                  <div className="absolute inset-0 bg-amber-500/10 rounded-full blur-md"></div>
                  <Moon className="w-8 h-8 text-amber-200/90 relative z-10" />
                </motion.div>
                <h1 className="text-3xl font-serif font-medium tracking-widest text-transparent bg-clip-text bg-gradient-to-b from-[#FDE68A] via-[#D97706] to-[#B45309] mb-4 drop-shadow-sm">
                  今日运势已成<br/>问一事解一惑
                </h1>
                <p className="text-sm text-amber-500/50 tracking-[0.2em] font-serif">
                  以周易之理 · 析当下决策
                </p>
              </div>

              {/* Input Area */}
              <div className="mb-10 relative group">
                <div className="absolute -inset-[1px] bg-gradient-to-r from-amber-500/30 via-purple-600/20 to-amber-500/30 rounded-2xl blur-sm opacity-30 group-focus-within:opacity-70 transition duration-700"></div>
                <div className="relative bg-[#050507] border border-white/10 group-focus-within:border-amber-500/40 rounded-2xl overflow-hidden shadow-2xl transition-colors duration-500">
                  <textarea
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="我是否适合换工作？&#10;这段关系会如何发展？&#10;现在适合做这个决定吗？"
                    className="w-full h-40 bg-transparent text-amber-50/90 placeholder:text-zinc-700 p-6 resize-none focus:outline-none text-base leading-relaxed font-serif tracking-wide"
                  />
                  <div className="absolute bottom-4 right-5 text-xs text-zinc-600 font-mono">
                    {question.length}/100
                  </div>
                </div>
              </div>

              {/* Recommended Questions */}
              <div className="mb-auto">
                <p className="text-xs text-zinc-600 mb-4 tracking-[0.2em] uppercase font-serif">灵感推荐</p>
                <div className="flex flex-wrap gap-3">
                  {RECOMMENDED_QUESTIONS.map((q, idx) => (
                    <motion.button
                      key={idx}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setQuestion(q)}
                      className="text-left px-5 py-3 rounded-xl bg-[#0A0A0C] border border-white/5 hover:bg-[#121214] hover:border-amber-500/30 hover:text-amber-200 transition-all text-sm text-zinc-400 tracking-wider shadow-lg"
                    >
                      {q}
                    </motion.button>
                  ))}
                </div>
              </div>

              {/* Action Area */}
              <div className="mt-12 flex flex-col items-center">
                <motion.button
                  whileHover={{ scale: 1.02, filter: "brightness(1.1)" }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleAsk(question)}
                  disabled={!question.trim()}
                  className="w-full relative overflow-hidden rounded-2xl group disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_30px_rgba(88,28,135,0.3)]"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-[#2A0845] via-[#4C1D95] to-[#2A0845] transition-transform duration-700 group-hover:scale-105"></div>
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-r from-transparent via-amber-500/20 to-transparent transition-opacity duration-700 transform -skew-x-12 translate-x-full group-hover:translate-x-[-100%]"></div>
                  <div className="relative px-6 py-4 flex items-center justify-center gap-3 border border-amber-500/30 rounded-2xl">
                    <Sparkles className="w-5 h-5 text-amber-300" />
                    <span className="font-serif font-medium text-lg tracking-[0.2em] text-amber-200">立即起卦</span>
                  </div>
                </motion.button>
                <p className="mt-6 text-xs text-zinc-600 tracking-[0.2em]">
                  每日可免费测算1次
                </p>
              </div>
            </motion.div>
          )}

          {view === 'loading' && (
            <motion.div 
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, filter: 'blur(10px)' }}
              className="flex-1 flex flex-col items-center justify-center relative z-10"
            >
              <div className="relative w-32 h-32 flex items-center justify-center mb-8">
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 border-[1px] border-dashed border-amber-500/20 rounded-full"
                />
                <motion.div 
                  animate={{ rotate: -360 }}
                  transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-4 border-[1px] border-purple-500/20 rounded-full"
                />
                <div className="absolute inset-8 bg-gradient-to-br from-amber-500/10 to-purple-600/10 rounded-full blur-md"></div>
                <Compass className="w-10 h-10 text-amber-300/80 animate-pulse relative z-10" />
              </div>
              <motion.p 
                animate={{ opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 3, repeat: Infinity }}
                className="text-lg font-serif tracking-[0.3em] text-amber-200/80"
              >
                ⏳ 正在推演天机...
              </motion.p>
            </motion.div>
          )}

          {view === 'result' && result && (
            <motion.div 
              key="result"
              variants={containerVariants}
              initial="hidden"
              animate="show"
              className="flex-1 flex flex-col px-5 pt-12 pb-10 relative z-10 overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-6">
                <motion.button 
                  variants={{ hidden: { opacity: 0 }, show: { opacity: 1 } }}
                  onClick={goBack}
                  className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors border border-white/10 shrink-0"
                >
                  <ChevronLeft className="w-6 h-6 text-zinc-400" />
                </motion.button>
                {currentRecord && (
                  <div className="text-xs text-zinc-500 tracking-widest">
                    {currentRecord.date}
                  </div>
                )}
              </div>

              <div className="space-y-6 pb-8">
                {/* Part 1: Conclusion */}
                <motion.div variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }} className="text-center py-6 relative">
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-px bg-gradient-to-r from-transparent via-amber-500/50 to-transparent"></div>
                  <p className="text-xs text-amber-500/60 mb-4 tracking-[0.3em] font-serif">
                    {currentRecord ? '当时所问' : '天机已现'}
                  </p>
                  <h2 className="text-3xl md:text-4xl font-serif font-medium leading-tight text-transparent bg-clip-text bg-gradient-to-b from-[#FDE68A] via-[#F5CB5C] to-[#D97706] drop-shadow-[0_2px_10px_rgba(217,119,6,0.2)] px-4">
                    "{currentRecord ? question : result.conclusion}"
                  </h2>
                  {currentRecord && (
                    <p className="mt-6 text-amber-400/80 font-serif tracking-widest text-lg">
                      {result.conclusion}
                    </p>
                  )}
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-px bg-gradient-to-r from-transparent via-amber-500/50 to-transparent"></div>
                </motion.div>

                {/* Part 2: Hexagram Analysis */}
                <Card>
                  <div className="flex items-center gap-2 mb-5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <h3 className="text-sm font-medium text-amber-200/90 tracking-[0.2em] font-serif">卦象解析</h3>
                  </div>
                  <div className="mb-4">
                    <span className="inline-block px-4 py-2 rounded-xl bg-gradient-to-b from-[#2A0845]/60 to-[#0A0A0C] border border-amber-500/30 text-amber-300 font-serif text-xl tracking-widest shadow-[0_0_15px_rgba(88,28,135,0.5)]">
                      {result.hexagramName}
                    </span>
                  </div>
                  <p className="text-zinc-300/90 leading-relaxed text-sm font-serif tracking-wide">
                    {result.hexagramMeaning}
                  </p>
                </Card>

                {/* Part 3: Trend Judgment */}
                <Card>
                  <div className="flex items-center gap-2 mb-5">
                    <Clock className="w-4 h-4 text-purple-400" />
                    <h3 className="text-sm font-medium text-purple-200/90 tracking-[0.2em] font-serif">趋势判断</h3>
                  </div>
                  <div className="space-y-4">
                    <div className="bg-[#050507]/50 rounded-xl p-5 border border-white/[0.03]">
                      <div className="text-xs text-zinc-500 mb-2 tracking-widest font-serif">短期 (1-3个月)</div>
                      <p className="text-zinc-300 text-sm leading-relaxed font-serif tracking-wide">{result.shortTerm}</p>
                    </div>
                    <div className="bg-[#050507]/50 rounded-xl p-5 border border-white/[0.03]">
                      <div className="text-xs text-zinc-500 mb-2 tracking-widest font-serif">中期 (半年及以上)</div>
                      <p className="text-zinc-300 text-sm leading-relaxed font-serif tracking-wide">{result.midTerm}</p>
                    </div>
                  </div>
                </Card>

                {/* Part 4: Direct Advice */}
                <Card>
                  <div className="flex items-center gap-2 mb-5">
                    <Compass className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-sm font-medium text-emerald-200/90 tracking-[0.2em] font-serif">锦囊妙计</h3>
                  </div>
                  <p className="text-zinc-200 leading-loose text-base font-serif tracking-wide">
                    {result.advice}
                  </p>
                </Card>

                {/* Part 5: Feedback Module (Only for History Records) */}
                {currentRecord && (
                  <Card className="mt-8 border-amber-500/20 bg-amber-900/10">
                    <div className="text-center mb-6">
                      <h3 className="text-base font-medium text-amber-100 tracking-widest mb-2 font-serif">
                        现在来看，这个判断是否应验？
                      </h3>
                      <p className="text-xs text-zinc-400 font-serif tracking-widest">你的反馈将帮助提升推演的准确度</p>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <button
                        onClick={() => setRecordStatus(currentRecord.id, 'verified')}
                        className={`flex flex-col items-center justify-center py-4 rounded-2xl border transition-all duration-300 ${
                          currentRecord.status === 'verified'
                            ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.2)]'
                            : 'bg-[#0A0A0C] border-white/10 text-zinc-500 hover:bg-white/5 hover:border-emerald-500/30 hover:text-emerald-400/80'
                        }`}
                      >
                        <CheckCircle2 className="w-6 h-6 mb-2" />
                        <span className="text-xs tracking-widest font-serif">是</span>
                      </button>
                      <button
                        onClick={() => setRecordStatus(currentRecord.id, 'failed')}
                        className={`flex flex-col items-center justify-center py-4 rounded-2xl border transition-all duration-300 ${
                          currentRecord.status === 'failed'
                            ? 'bg-rose-500/10 border-rose-500/40 text-rose-300 shadow-[0_0_15px_rgba(244,63,94,0.2)]'
                            : 'bg-[#0A0A0C] border-white/10 text-zinc-500 hover:bg-white/5 hover:border-rose-500/30 hover:text-rose-400/80'
                        }`}
                      >
                        <XCircle className="w-6 h-6 mb-2" />
                        <span className="text-xs tracking-widest font-serif">否</span>
                      </button>
                      <button
                        onClick={() => setRecordStatus(currentRecord.id, 'uncertain')}
                        className={`flex flex-col items-center justify-center py-4 rounded-2xl border transition-all duration-300 ${
                          currentRecord.status === 'uncertain'
                            ? 'bg-amber-500/10 border-amber-500/40 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.2)]'
                            : 'bg-[#0A0A0C] border-white/10 text-zinc-500 hover:bg-white/5 hover:border-amber-500/30 hover:text-amber-400/80'
                        }`}
                      >
                        <HelpCircle className="w-6 h-6 mb-2" />
                        <span className="text-xs tracking-widest font-serif">不确定</span>
                      </button>
                    </div>
                  </Card>
                )}
              </div>

              {/* Bottom Actions */}
              <motion.div 
                variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}
                className="mt-auto space-y-3 pt-4 border-t border-white/5"
              >
                {!currentRecord ? (
                  <>
                    <ActionButton 
                      icon={Bookmark} 
                      label="👉 记录此问题" 
                      onClick={handleSaveRecord} 
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <ActionButton 
                        icon={Clock} 
                        label="3天后提醒我" 
                        onClick={() => alert("已设置提醒")} 
                      />
                      <ActionButton 
                        icon={RefreshCcw} 
                        label="再问一卦" 
                        onClick={reset} 
                        primary
                      />
                    </div>
                  </>
                ) : (
                  <ActionButton 
                    icon={RefreshCcw} 
                    label="👉 再问一次类似问题" 
                    onClick={() => handleAsk(question)} 
                    primary
                  />
                )}
              </motion.div>
            </motion.div>
          )}

          {view === 'history' && (
            <motion.div 
              key="history"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className="flex-1 flex flex-col px-5 pt-12 pb-10 relative z-10 h-full"
            >
              {/* Header */}
              <div className="flex items-center mb-8">
                <button 
                  onClick={goBack}
                  className="w-10 h-10 rounded-full bg-[#0A0A0C] flex items-center justify-center hover:bg-white/5 transition-colors border border-white/10 shrink-0 shadow-lg"
                >
                  <ChevronLeft className="w-5 h-5 text-amber-200/80" />
                </button>
                <h1 className="text-xl font-serif font-medium tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-amber-100 to-amber-400 ml-4">
                  📜 我的命运记录
                </h1>
              </div>

              {/* List Area */}
              <div className="flex-1 overflow-y-auto pb-8 space-y-4 pr-1">
                {records.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center mt-20">
                    <div className="w-20 h-20 rounded-full bg-[#0A0A0C] border border-white/5 flex items-center justify-center mb-6 shadow-lg">
                      <BookOpen className="w-8 h-8 text-zinc-600" />
                    </div>
                    <p className="text-zinc-500 tracking-widest mb-8 font-serif">天机未显，去问一卦吧</p>
                    <button 
                      onClick={reset}
                      className="px-8 py-3 rounded-2xl bg-gradient-to-r from-[#2A0845] to-[#1A0B2E] border border-amber-500/30 text-amber-300 text-sm tracking-widest hover:shadow-[0_0_20px_rgba(217,119,6,0.15)] transition-all duration-300 font-serif"
                    >
                      开始测算
                    </button>
                  </div>
                ) : (
                  records.map((record, idx) => (
                    <motion.div
                      key={record.id}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.1 }}
                      onClick={() => viewRecord(record)}
                      className="bg-[#0A0A0C]/90 backdrop-blur-xl border border-white/5 rounded-2xl p-6 cursor-pointer hover:bg-[#121214] hover:border-amber-500/30 hover:shadow-[0_8px_30px_rgba(217,119,6,0.08)] transition-all duration-500 group relative overflow-hidden"
                    >
                      <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-amber-500/50 to-purple-600/50 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                      <div className="flex justify-between items-start mb-3 gap-4">
                        <h3 className="text-zinc-200 font-serif font-medium text-lg leading-snug group-hover:text-amber-200 transition-colors tracking-wide">
                          {record.question}
                        </h3>
                        <StatusTag status={record.status} />
                      </div>
                      <div className="text-xs text-zinc-600 tracking-widest mb-4 font-mono">
                        {record.date}
                      </div>
                      <div className="text-sm text-zinc-400/90 line-clamp-2 border-t border-white/5 pt-4 font-serif leading-relaxed">
                        <span className="text-amber-500/80 mr-2 border border-amber-500/20 px-1.5 py-0.5 rounded text-xs">
                          {record.result.hexagramName}
                        </span>
                        {record.result.conclusion}
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
