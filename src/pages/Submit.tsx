import { useState, useEffect, useRef } from 'react';
import type { ChangeEvent, MouseEvent } from 'react';
import { UploadCloud, ChevronRight, File, X, AlertCircle, Users, Search, UserCheck } from 'lucide-react';
import { RESEARCH_LABS, LAB_DIRECTORS_BY_LAB } from '../data/labs';

interface StudentUser {
  id?: number;
  ion_username: string;
  full_name: string;
  grade?: number;
}

interface CollaboratingMember {
  name: string;
  lab: string;
  labDirector: string;
  externalMentorName: string;
}

export default function Submit() {
  const [title, setTitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [lab, setLab] = useState('');
  const [labDirector, setLabDirector] = useState('');
  const [externalMentorName, setExternalMentorName] = useState('');
  
  // Cross-listed project states
  const [isCrossListed, setIsCrossListed] = useState(false);
  const [crossLab, setCrossLab] = useState('');
  const [crossLabDirector, setCrossLabDirector] = useState('');
  const [crossExternalMentorName, setCrossExternalMentorName] = useState('');
  const [collaboratingMembers, setCollaboratingMembers] = useState<CollaboratingMember[]>([
    { name: '', lab: '', labDirector: '', externalMentorName: '' }
  ]);

  // Partner selection from Ion
  const [currentUser, setCurrentUser] = useState<StudentUser | null>(null);
  const [selectedPartners, setSelectedPartners] = useState<StudentUser[]>([]);
  const [partnerQuery, setPartnerQuery] = useState('');
  const [partnerCandidates, setPartnerCandidates] = useState<StudentUser[]>([]);
  const [isSearchingPartners, setIsSearchingPartners] = useState(false);
  const [showPartnerDropdown, setShowPartnerDropdown] = useState(false);
  const partnerInputRef = useRef<HTMLInputElement>(null);
  const partnerDropdownRef = useRef<HTMLDivElement>(null);

  // Teams can consist of up to 4 people (lead student + up to 3 partners)
  const teamMemberCount = (currentUser ? 1 : 0) + selectedPartners.length;
  const isTeamCapReached = teamMemberCount >= 4;

  const [format, setFormat] = useState('Full Presentation (20 min)');
  const [food, setFood] = useState('Panera Bread');
  const [abstract, setAbstract] = useState('');
  
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [currentStatus, setCurrentStatus] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState<string | null>(null);

  // Fetch current user and existing draft on mount
  useEffect(() => {
    const fetchUserAndDraft = async () => {
      try {
        const userResp = await fetch('http://localhost:8000/api/me', {
          credentials: 'include',
        });
        if (userResp.ok) {
          const userData = await userResp.json();
          setCurrentUser(userData);
        }
      } catch (err) {
        console.error("Failed to load user profile:", err);
      }

      try {
        const response = await fetch('http://localhost:8000/api/project/me', {
          credentials: 'include',
        });
        if (response.ok) {
          const data = await response.json();
          setTitle(data.title || '');
          setAuthors(data.authors || '');
          setLab(data.lab || '');
          setLabDirector(data.lab_director || '');
          setExternalMentorName(data.external_mentor_name || '');
          setIsCrossListed(Boolean(data.is_cross_listed));
          setCrossLab(data.cross_lab || '');
          setCrossLabDirector(data.cross_lab_director || '');
          setCrossExternalMentorName(data.cross_external_mentor_name || '');
          if (data.collaborating_members && Array.isArray(data.collaborating_members) && data.collaborating_members.length > 0) {
            setCollaboratingMembers(data.collaborating_members);
          } else if (data.cross_lab) {
            setCollaboratingMembers([{
              name: '',
              lab: data.cross_lab || '',
              labDirector: data.cross_lab_director || '',
              externalMentorName: data.cross_external_mentor_name || ''
            }]);
          } else {
            setCollaboratingMembers([{ name: '', lab: '', labDirector: '', externalMentorName: '' }]);
          }
          setFormat(data.format || 'Full Presentation (20 min)');
          setFood(data.food || 'Panera Bread');
          setAbstract(data.abstract || '');
          setCurrentStatus(data.status);
          setReviewNote(data.review_note || null);
        }
      } catch (error) {
        console.error("Failed to load draft row profiles:", error);
      }
    };
    fetchUserAndDraft();
  }, []);

  // Sync author list string whenever current user or selected partners change
  const syncAuthors = (partners: StudentUser[]) => {
    const names: string[] = [];
    if (currentUser?.full_name) {
      names.push(currentUser.full_name);
    }
    partners.forEach((p) => {
      if (!names.includes(p.full_name)) {
        names.push(p.full_name);
      }
    });
    if (names.length > 0) {
      setAuthors(names.join(', '));
    }
  };

  // Search partners from Ion API (restricted strictly to grade 12 seniors, capped at team of 4)
  useEffect(() => {
    const searchTimer = setTimeout(async () => {
      if (!showPartnerDropdown || isTeamCapReached) return;
      setIsSearchingPartners(true);
      try {
        const res = await fetch(`http://localhost:8000/api/ion/students?q=${encodeURIComponent(partnerQuery)}`, {
          credentials: 'include',
        });
        if (res.ok) {
          const data = await res.json();
          const list: StudentUser[] = data.students || [];
          // Filter to only seniors (grade 12), excluding current user and already added partners
          const filtered = list.filter(
            (s) =>
              (s.grade === 12 || s.grade === undefined) &&
              s.ion_username !== currentUser?.ion_username &&
              !selectedPartners.some((p) => p.ion_username === s.ion_username)
          );
          setPartnerCandidates(filtered);
        }
      } catch (err) {
        console.error("Failed to fetch students from Ion:", err);
      } finally {
        setIsSearchingPartners(false);
      }
    }, 200);

    return () => clearTimeout(searchTimer);
  }, [partnerQuery, showPartnerDropdown, isTeamCapReached, currentUser, selectedPartners]);

  // Close partner dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: globalThis.MouseEvent) => {
      if (
        partnerDropdownRef.current &&
        !partnerDropdownRef.current.contains(e.target as Node) &&
        partnerInputRef.current &&
        !partnerInputRef.current.contains(e.target as Node)
      ) {
        setShowPartnerDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const addPartner = (student: StudentUser) => {
    // Teams can consist of up to 4 people total
    if (teamMemberCount >= 4) return;
    // Strictly cap to only seniors (grade 12)
    if (student.grade && student.grade !== 12) return;
    const updated = [...selectedPartners, student];
    setSelectedPartners(updated);
    syncAuthors(updated);
    setPartnerQuery('');
    setShowPartnerDropdown(false);
  };

  const removePartner = (username: string) => {
    const updated = selectedPartners.filter((p) => p.ion_username !== username);
    setSelectedPartners(updated);
    syncAuthors(updated);
  };

  const addCollaboratingMember = () => {
    // Teams can consist of up to 4 people. Add a cap of 4 people.
    if (collaboratingMembers.length >= 4) return;
    setCollaboratingMembers((prev) => [
      ...prev,
      { name: '', lab: '', labDirector: '', externalMentorName: '' }
    ]);
  };

  const removeCollaboratingMember = (index: number) => {
    if (collaboratingMembers.length <= 1) return;
    setCollaboratingMembers((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length > 0) {
        setCrossLab(next[0].lab);
        setCrossLabDirector(next[0].labDirector);
        setCrossExternalMentorName(next[0].externalMentorName);
      }
      return next;
    });
  };

  const updateCollaboratingMember = (index: number, field: keyof CollaboratingMember, value: string) => {
    setCollaboratingMembers((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };

      if (field === 'lab') {
        const directors = LAB_DIRECTORS_BY_LAB[value] || [];
        if (!directors.includes(next[index].labDirector) && next[index].labDirector !== 'External Mentor') {
          next[index].labDirector = directors.length > 0 ? directors[0] : '';
        }
        if (value === 'External Mentorship' && !next[index].labDirector) {
          next[index].labDirector = 'External Mentor';
        }
      }

      if (index === 0) {
        if (field === 'lab') setCrossLab(next[0].lab);
        if (field === 'labDirector') setCrossLabDirector(next[0].labDirector);
        if (field === 'externalMentorName') setCrossExternalMentorName(next[0].externalMentorName);
      }

      return next;
    });
  };

  const handleLabChange = (newLab: string) => {
    setLab(newLab);
    const directors = LAB_DIRECTORS_BY_LAB[newLab] || [];
    if (!directors.includes(labDirector) && labDirector !== 'External Mentor') {
      setLabDirector(directors.length > 0 ? directors[0] : '');
    }
    if (newLab === 'External Mentorship') {
      if (!labDirector) setLabDirector('External Mentor');
    }
  };

  const handleCrossLabChange = (newCrossLab: string) => {
    setCrossLab(newCrossLab);
    const directors = LAB_DIRECTORS_BY_LAB[newCrossLab] || [];
    if (!directors.includes(crossLabDirector) && crossLabDirector !== 'External Mentor') {
      setCrossLabDirector(directors.length > 0 ? directors[0] : '');
    }
    if (newCrossLab === 'External Mentorship') {
      if (!crossLabDirector) setCrossLabDirector('External Mentor');
    }
  };

  const onUploadAreaClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFile = e.target.files[0];
      if (selectedFile.size > 50 * 1024 * 1024) {
        setStatusMessage({ type: 'error', text: 'File sizes must not exceed 50MB limits.' });
        return;
      }
      setFile(selectedFile);
    }
  };

  const removeFile = (e: MouseEvent) => {
    e.stopPropagation();
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const saveProject = async (isDraft: boolean) => {
    setStatusMessage(null);

    // Apply strict field parsing restrictions ONLY during a final submission action
    if (!isDraft) {
      if (!title.trim() || !authors.trim() || !abstract.trim() || !lab || lab === 'Select a lab...') {
        setStatusMessage({ type: 'error', text: 'Please fill out all mandatory input fields before final submission.' });
        return;
      }
      if (!labDirector || labDirector === 'Select lab director...') {
        setStatusMessage({ type: 'error', text: 'Please select a Lab Director for your primary lab.' });
        return;
      }
      if (labDirector === 'External Mentor' && !externalMentorName.trim()) {
        setStatusMessage({ type: 'error', text: 'Please provide your external mentor name and affiliation.' });
        return;
      }
      if (isCrossListed) {
        if (collaboratingMembers.length > 4) {
          setStatusMessage({ type: 'error', text: 'Teams can consist of up to 4 people. Collaborating members cannot exceed 4.' });
          return;
        }
        for (let i = 0; i < collaboratingMembers.length; i++) {
          const m = collaboratingMembers[i];
          const memberLabel = collaboratingMembers.length > 1 ? ` for Member #${i + 1}` : '';
          if (!m.lab || m.lab === 'Select collaborating lab...') {
            setStatusMessage({ type: 'error', text: `Please select a collaborating lab${memberLabel}.` });
            return;
          }
          if (!m.labDirector || m.labDirector === 'Select collaborating director...') {
            setStatusMessage({ type: 'error', text: `Please select a collaborating lab director${memberLabel}.` });
            return;
          }
          if (m.labDirector === 'External Mentor' && !m.externalMentorName.trim()) {
            setStatusMessage({ type: 'error', text: `Please provide the collaborating external mentor name and affiliation${memberLabel}.` });
            return;
          }
        }
      }
    }

    setIsSubmitting(true);

    const firstCollab = collaboratingMembers[0] || { lab: '', labDirector: '', externalMentorName: '' };
    const formData = new FormData();
    formData.append('title', title);
    formData.append('authors', authors);
    formData.append('lab', lab);
    formData.append('lab_director', labDirector);
    formData.append('external_mentor_name', externalMentorName);
    formData.append('is_cross_listed', isCrossListed ? 'true' : 'false');
    formData.append('cross_lab', isCrossListed ? firstCollab.lab : '');
    formData.append('cross_lab_director', isCrossListed ? firstCollab.labDirector : '');
    formData.append('cross_external_mentor_name', isCrossListed ? firstCollab.externalMentorName : '');
    formData.append('collaborating_members', isCrossListed ? JSON.stringify(collaboratingMembers) : '[]');
    formData.append('format', format);
    formData.append('food', food);
    formData.append('abstract', abstract);
    formData.append('status', isDraft ? 'Draft' : 'Pending Review');
    if (file) {
      formData.append('file', file);
    }

    try {
      const response = await fetch('http://localhost:8000/api/submit', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setCurrentStatus(data.status);
        setStatusMessage({
          type: 'success',
          text: isDraft 
            ? 'Draft progress saved safely to relational registry database.' 
            : `Project submitted final! Assigned Reference ID: PRJ-${data.project_id + 100}`,
        });
      } else {
        setStatusMessage({ type: 'error', text: data.error || 'Server rejected the database ingestion transaction.' });
      }
    } catch (error) {
      console.error("Submission operational failure:", error);
      setStatusMessage({ type: 'error', text: 'Network connection failure. Verify Flask endpoint availability.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentLabDirectors = LAB_DIRECTORS_BY_LAB[lab] || [];
  const crossLabDirectors = LAB_DIRECTORS_BY_LAB[crossLab] || [];

  return (
    <div className="bg-slate-50 py-10 w-full">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="mb-8">
          <div className="flex items-center text-sm font-medium text-slate-500 mb-2">
            Home <ChevronRight className="w-4 h-4 mx-1" /> Submissions
          </div>
          <h1 className="text-3xl font-display font-bold text-slate-900">Project Submission</h1>
          
          {currentStatus && (
            <div className="mt-2 flex flex-col gap-2">
              <span className={`inline-flex w-max items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                currentStatus === 'Approved' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' :
                currentStatus === 'Denied' ? 'bg-rose-100 text-rose-800 border border-rose-200' :
                currentStatus === 'Revisions Requested' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                'bg-blue-100 text-blue-800 border border-blue-200'
              }`}>
                Current Status: {currentStatus}
              </span>
            </div>
          )}

          {/* Real-time Administrative Note Review Display Card */}
          {currentStatus === 'Revisions Requested' && (
            <div className="mt-4 p-4 border border-amber-200 bg-amber-50 text-amber-900 rounded-xl text-sm shadow-sm">
              <p className="font-bold flex items-center gap-1.5 text-amber-800">
                <AlertCircle size={16} /> Revisions Requested by Lab Director:
              </p>
              <p className="mt-2 text-slate-700 bg-white border border-amber-100 p-3 rounded-lg font-medium whitespace-pre-line shadow-inner italic">
                {reviewNote || "No modification details submitted. Coordinate with your lab supervisor for explicit update instructions."}
              </p>
            </div>
          )}
        </div>

        {statusMessage && (
          <div className={`mb-6 p-4 rounded-md border text-sm font-medium ${
            statusMessage.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}>
            {statusMessage.text}
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-8">
            <form className="space-y-8" onSubmit={(e) => e.preventDefault()}>
              <div>
                <h2 className="text-lg font-semibold text-slate-900 border-b border-slate-100 pb-3 mb-5">Information about the lab</h2>
                <div className="grid grid-cols-1 gap-6">
                  
                  {/* Project Title */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Project Title</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm bg-white text-sm focus:ring-blue-500 focus:border-blue-500"
                      placeholder="e.g. Convolutional Neural Networks..."
                      disabled={isSubmitting}
                    />
                  </div>

                  {/* Partner Selection from Ion */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-sm font-medium text-slate-700 flex items-center gap-1.5">
                        <Users size={16} className="text-blue-600" /> Research Partner(s) (Add from Ion)
                      </label>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${
                        teamMemberCount >= 4 
                          ? 'bg-amber-100 text-amber-800 border-amber-300' 
                          : 'bg-blue-50 text-blue-700 border-blue-200'
                      }`}>
                        {teamMemberCount}/4 Team Members {teamMemberCount >= 4 ? '(Cap Reached)' : ''}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mb-2">
                      Search and select co-authors registered on TJHSST Ion. Only seniors (Grade 12) may be added. Teams can consist of up to 4 people.
                    </p>

                    {/* Selected Partners Badges */}
                    <div className="flex flex-wrap gap-2 mb-2 items-center">
                      {currentUser && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                          <UserCheck size={12} /> {currentUser.full_name} (Lead)
                        </span>
                      )}
                      {selectedPartners.map((partner) => (
                        <span
                          key={partner.ion_username}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-300"
                        >
                          <span>{partner.full_name}</span>
                          <span className="text-slate-400 font-normal">@{partner.ion_username}</span>
                          <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1 py-0.2 rounded">
                            Grade 12
                          </span>
                          <button
                            type="button"
                            onClick={() => removePartner(partner.ion_username)}
                            className="text-slate-400 hover:text-rose-600 ml-1 transition-colors cursor-pointer"
                            title="Remove partner"
                          >
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                    </div>

                    {/* Search Input and Ion Dropdown or Cap Banner */}
                    {isTeamCapReached ? (
                      <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg text-xs font-medium text-amber-800 flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <AlertCircle size={14} className="text-amber-600" />
                          Team limit reached: Teams can consist of up to 4 people. Remove a partner to add someone else.
                        </span>
                        <span className="font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded text-[11px]">
                          4/4 Members
                        </span>
                      </div>
                    ) : (
                      <div className="relative">
                        <div className="relative">
                          <input
                            ref={partnerInputRef}
                            type="text"
                            value={partnerQuery}
                            onChange={(e) => {
                              setPartnerQuery(e.target.value);
                              setShowPartnerDropdown(true);
                            }}
                            onFocus={() => setShowPartnerDropdown(true)}
                            className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-md shadow-sm bg-white text-sm focus:ring-blue-500 focus:border-blue-500"
                            placeholder="Type student name or Ion username to add partner (Grade 12 only)..."
                            disabled={isSubmitting}
                          />
                          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
                        </div>

                        {showPartnerDropdown && (
                          <div
                            ref={partnerDropdownRef}
                            className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-56 overflow-y-auto divide-y divide-slate-100"
                          >
                            {isSearchingPartners ? (
                              <div className="p-3 text-xs text-slate-400 text-center animate-pulse">
                                Searching Ion senior directory (Grade 12)...
                              </div>
                            ) : partnerCandidates.length === 0 ? (
                              <div className="p-3 text-xs text-slate-500 text-center">
                                No matching senior students (Grade 12) found on Ion.
                              </div>
                            ) : (
                              partnerCandidates.map((student) => (
                                <button
                                  key={student.ion_username}
                                  type="button"
                                  onClick={() => addPartner(student)}
                                  className="w-full text-left px-4 py-2 text-sm hover:bg-blue-50 flex items-center justify-between transition-colors cursor-pointer"
                                >
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-medium text-slate-900">{student.full_name}</span>
                                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                                        Grade 12 Senior
                                      </span>
                                    </div>
                                    <span className="text-xs text-slate-500">@{student.ion_username}</span>
                                  </div>
                                  <span className="text-[11px] font-semibold text-blue-600 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded">
                                    + Add Partner
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Combined Author(s) Display & Fine-tune */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Author(s) as printed in symposium program</label>
                    <input
                      type="text"
                      value={authors}
                      onChange={(e) => setAuthors(e.target.value)}
                      className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm bg-white text-sm focus:ring-blue-500 focus:border-blue-500"
                      placeholder="e.g. Shaun Saladi, Addison Gutherie"
                      disabled={isSubmitting}
                    />
                    <p className="text-xs text-slate-400 mt-1">
                      Automatically generated from your profile and added partners. You may fine-tune the exact formatting above.
                    </p>
                  </div>

                  {/* Primary Lab & Lab Director */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Research Lab / Mentorship</label>
                      <select 
                        value={lab}
                        onChange={(e) => handleLabChange(e.target.value)}
                        className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm bg-white text-sm focus:ring-blue-500 focus:border-blue-500"
                        disabled={isSubmitting}
                      >
                        <option value="">Select a lab...</option>
                        {RESEARCH_LABS.map((labOption) => (
                          <option key={labOption} value={labOption}>
                            {labOption}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Lab Director
                      </label>
                      <select 
                        value={labDirector}
                        onChange={(e) => setLabDirector(e.target.value)}
                        className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm bg-white text-sm focus:ring-blue-500 focus:border-blue-500"
                        disabled={isSubmitting || !lab}
                      >
                        <option value="">Select lab director...</option>
                        {currentLabDirectors.map((director) => (
                          <option key={director} value={director}>
                            {director}
                          </option>
                        ))}
                        <option value="External Mentor">External Mentor / Other</option>
                      </select>
                    </div>
                  </div>

                  {/* External Mentor Input if applicable */}
                  {(labDirector === 'External Mentor' || lab === 'External Mentorship') && (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                      <label className="block text-sm font-semibold text-slate-800">
                        External Mentor Name & Affiliation / Organization
                      </label>
                      <p className="text-xs text-slate-500 mb-2">
                        External mentorship students: please enter the full name and institutional affiliation of your external research mentor.
                      </p>
                      <input
                        type="text"
                        value={externalMentorName}
                        onChange={(e) => setExternalMentorName(e.target.value)}
                        className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm bg-white text-sm focus:ring-blue-500 focus:border-blue-500"
                        placeholder="e.g. Dr. Jane Smith (National Institutes of Health / NIH)"
                        disabled={isSubmitting}
                      />
                    </div>
                  )}

                  {/* Cross-listed project section */}
                  <div className="pt-2">
                    <div className="flex items-start gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
                      <input
                        id="cross-listed"
                        type="checkbox"
                        checked={isCrossListed}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setIsCrossListed(checked);
                          if (!checked) {
                            setCrossLab('');
                            setCrossLabDirector('');
                            setCrossExternalMentorName('');
                            setCollaboratingMembers([{ name: '', lab: '', labDirector: '', externalMentorName: '' }]);
                          }
                        }}
                        className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500 border-slate-300 rounded cursor-pointer"
                        disabled={isSubmitting}
                      />
                      <label htmlFor="cross-listed" className="cursor-pointer">
                        <span className="block text-sm font-semibold text-slate-900">
                          Cross-listed project (collaboration between different labs)
                        </span>
                        <span className="block text-xs text-slate-500 mt-0.5">
                          Check this if your project is an approved cross-disciplinary collaboration spanning multiple TJ research laboratories.
                        </span>
                      </label>
                    </div>

                    {isCrossListed && (
                      <div className="mt-4 p-5 bg-blue-50/50 rounded-xl border border-blue-100 space-y-4">
                        <div className="flex items-center justify-between border-b border-blue-200/50 pb-2">
                          <div>
                            <h3 className="text-sm font-semibold text-blue-900">
                              Collaborating Laboratory Details
                            </h3>
                            <p className="text-xs text-blue-700/80 mt-0.5">
                              Teams can consist of up to 4 people. Add details for collaborating laboratory members.
                            </p>
                          </div>
                          <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                            collaboratingMembers.length >= 4
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : 'bg-blue-100 text-blue-800 border-blue-200'
                          }`}>
                            {collaboratingMembers.length} of 4 Members {collaboratingMembers.length >= 4 ? '(Cap Reached)' : ''}
                          </span>
                        </div>

                        <div className="space-y-4">
                          {collaboratingMembers.map((member, idx) => {
                            const memberDirectors = LAB_DIRECTORS_BY_LAB[member.lab] || [];
                            return (
                              <div
                                key={idx}
                                className="p-4 bg-white border border-blue-200 rounded-xl space-y-3 relative shadow-xs"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
                                    <Users size={14} className="text-blue-600" /> Collaborating Member #{idx + 1}
                                  </span>
                                  {collaboratingMembers.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => removeCollaboratingMember(idx)}
                                      className="text-xs text-rose-600 hover:text-rose-800 flex items-center gap-1 cursor-pointer font-medium"
                                      title="Remove member"
                                    >
                                      <X size={14} /> Remove Member
                                    </button>
                                  )}
                                </div>

                                {/* Member Name Input */}
                                <div>
                                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                                    Member Name (Optional / Partner in this Lab)
                                  </label>
                                  <input
                                    type="text"
                                    value={member.name}
                                    onChange={(e) => updateCollaboratingMember(idx, 'name', e.target.value)}
                                    className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm bg-white text-sm focus:ring-blue-500 focus:border-blue-500"
                                    placeholder="e.g. Addison Gutherie (or select/type member name)"
                                    disabled={isSubmitting}
                                  />
                                  {selectedPartners.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                      <span className="text-[11px] text-slate-400">Quick-assign partner:</span>
                                      {selectedPartners.map((p) => (
                                        <button
                                          key={p.ion_username}
                                          type="button"
                                          onClick={() => updateCollaboratingMember(idx, 'name', p.full_name)}
                                          className="text-[11px] px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-blue-800 transition-colors cursor-pointer border border-slate-200"
                                        >
                                          {p.full_name}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                                      Collaborating Lab
                                    </label>
                                    <select
                                      value={member.lab}
                                      onChange={(e) => updateCollaboratingMember(idx, 'lab', e.target.value)}
                                      className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm bg-white text-sm focus:ring-blue-500 focus:border-blue-500"
                                      disabled={isSubmitting}
                                    >
                                      <option value="">Select collaborating lab...</option>
                                      {RESEARCH_LABS.filter((l) => l !== lab).map((l) => (
                                        <option key={l} value={l}>
                                          {l}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                                      Collaborating Lab Director
                                    </label>
                                    <select
                                      value={member.labDirector}
                                      onChange={(e) => updateCollaboratingMember(idx, 'labDirector', e.target.value)}
                                      className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm bg-white text-sm focus:ring-blue-500 focus:border-blue-500"
                                      disabled={isSubmitting || !member.lab}
                                    >
                                      <option value="">Select collaborating director...</option>
                                      {memberDirectors.map((dir) => (
                                        <option key={dir} value={dir}>
                                          {dir}
                                        </option>
                                      ))}
                                      <option value="External Mentor">External Mentor / Other</option>
                                    </select>
                                  </div>
                                </div>

                                {(member.labDirector === 'External Mentor' || member.lab === 'External Mentorship') && (
                                  <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                                      Collaborating External Mentor Name & Affiliation
                                    </label>
                                    <input
                                      type="text"
                                      value={member.externalMentorName}
                                      onChange={(e) => updateCollaboratingMember(idx, 'externalMentorName', e.target.value)}
                                      className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm bg-white text-sm focus:ring-blue-500 focus:border-blue-500"
                                      placeholder="e.g. Dr. Robert Miller (University of Maryland)"
                                      disabled={isSubmitting}
                                    />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Add Another Member Action & Cap notice */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2">
                          {collaboratingMembers.length < 4 ? (
                            <button
                              type="button"
                              onClick={addCollaboratingMember}
                              disabled={isSubmitting}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-700 bg-white border border-blue-300 rounded-lg shadow-xs hover:bg-blue-50 hover:border-blue-400 transition-colors cursor-pointer"
                            >
                              <Users size={14} /> Add Another Member
                            </button>
                          ) : (
                            <div className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                              <AlertCircle size={14} className="text-amber-600" />
                              Maximum cap of 4 people reached (teams can consist of up to 4 people).
                            </div>
                          )}
                          <span className="text-xs text-slate-500">
                            Cap: 4 people maximum per team
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Format & Catering */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Format</label>
                      <select 
                        value={format}
                        onChange={(e) => setFormat(e.target.value)}
                        className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm bg-white text-sm focus:ring-blue-500 focus:border-blue-500"
                        disabled={isSubmitting}
                      >
                        <option>Full Presentation (20 min)</option>
                        <option>Poster Session</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Catering Request</label>
                      <select 
                        value={food}
                        onChange={(e) => setFood(e.target.value)}
                        className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm bg-white text-sm focus:ring-blue-500 focus:border-blue-500"
                        disabled={isSubmitting}
                      >
                        <option>Panera Bread</option>
                        <option>Noodles and Company</option>
                      </select>
                    </div>
                  </div>

                </div>
              </div>

              <div>
                <h2 className="text-lg font-semibold text-slate-900 border-b border-slate-100 pb-3 mb-5">Abstract & Details</h2>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Abstract</label>
                  <p className="text-xs text-slate-500 mb-2">Maximum 250 words. This will be printed in the symposium program.</p>
                  <textarea
                    rows={6}
                    value={abstract}
                    onChange={(e) => setAbstract(e.target.value)}
                    className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm bg-white resize-none text-sm focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter your abstract here..."
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div>
                <h2 className="text-lg font-semibold text-slate-900 border-b border-slate-100 pb-3 mb-5">Upload Artifacts</h2>
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept=".pdf,.pptx,image/*" />
                <div onClick={onUploadAreaClick} className="mt-2 flex justify-center px-6 pt-10 pb-12 border-2 border-slate-300 border-dashed rounded-lg bg-slate-50 relative group hover:border-blue-400 hover:bg-blue-50/50 transition-colors cursor-pointer">
                  <div className="space-y-2 text-center flex flex-col items-center">
                    {file ? (
                      <div className="flex flex-col items-center">
                        <div className="p-3 bg-blue-100 text-blue-700 rounded-full mb-2"><File className="h-8 w-8" /></div>
                        <p className="text-sm font-medium text-slate-800 max-w-xs truncate">{file.name}</p>
                        <button onClick={removeFile} className="mt-3 px-2.5 py-1 text-xs font-medium border border-slate-200 text-slate-600 bg-white rounded hover:bg-red-50 hover:text-red-600 transition-colors shadow-sm cursor-pointer">Remove File</button>
                      </div>
                    ) : (
                      <>
                        <UploadCloud className="mx-auto h-12 w-12 text-slate-400 group-hover:text-blue-500 transition-colors" />
                        <div className="flex text-sm text-slate-600"><span className="relative rounded-md font-medium text-blue-600">Upload a file</span><p className="pl-1">or drag and drop</p></div>
                        <p className="text-xs text-slate-500">PDF, PPTX, image files up to 50MB</p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </form>
          </div>

          <div className="bg-slate-50 px-8 py-5 border-t border-slate-200 flex justify-end gap-3">
            <button 
              onClick={() => saveProject(true)} 
              disabled={isSubmitting}
              className="px-5 py-2 border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Saving...' : 'Save Draft'}
            </button>
            <button 
              onClick={() => saveProject(false)} 
              disabled={isSubmitting}
              className="px-5 py-2 bg-blue-600 border border-transparent rounded-md text-sm font-medium text-white hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Final Project'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
