'use client';

import { useState, useEffect, useRef } from 'react';
import { KnowledgeItem } from './KnowledgeBaseManager';

interface KnowledgeItemEditorProps {
  item: KnowledgeItem | null;
  onSave: (item: Partial<KnowledgeItem>) => Promise<boolean>;
  onCancel: () => void;
}

export function KnowledgeItemEditor({ item, onSave, onCancel }: KnowledgeItemEditorProps) {
  const [formData, setFormData] = useState({
    question: '',
    answer: '',
    tags: [] as string[],
  });
  const [tagInput, setTagInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const questionRef = useRef<HTMLTextAreaElement>(null);
  const answerRef = useRef<HTMLTextAreaElement>(null);

  // Initialize form data
  useEffect(() => {
    if (item) {
      setFormData({
        question: item.question,
        answer: item.answer,
        tags: [...item.tags],
      });
    } else {
      setFormData({
        question: '',
        answer: '',
        tags: [],
      });
    }
    setErrors({});
  }, [item]);

  // Auto-resize textareas
  const autoResize = (textarea: HTMLTextAreaElement) => {
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 'px';
  };

  // Handle form field changes
  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // Handle tag management
  const handleAddTag = () => {
    const tag = tagInput.trim().toLowerCase();
    if (tag && !formData.tags.includes(tag)) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, tag],
      }));
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove),
    }));
  };

  const handleTagInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      handleAddTag();
    }
  };

  // Validate form
  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.question.trim()) {
      newErrors.question = 'Question is required';
    } else if (formData.question.length > 1000) {
      newErrors.question = 'Question must be 1000 characters or less';
    }

    if (!formData.answer.trim()) {
      newErrors.answer = 'Answer is required';
    } else if (formData.answer.length > 5000) {
      newErrors.answer = 'Answer must be 5000 characters or less';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setSaving(true);
    try {
      const success = await onSave({
        question: formData.question.trim(),
        answer: formData.answer.trim(),
        tags: formData.tags,
      });

      if (success) {
        onCancel(); // Close modal on success
      }
    } catch (error) {
      console.error('Error saving item:', error);
    } finally {
      setSaving(false);
    }
  };

  // Handle keyboard shortcuts
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onCancel();
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      handleSubmit(e as React.FormEvent);
    }
  };

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
      <div className="relative top-20 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-md bg-white">
        <div className="mt-3">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-medium text-gray-900">
              {item ? 'Edit Q&A Pair' : 'Add New Q&A Pair'}
            </h3>
            <button
              onClick={onCancel}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} onKeyDown={handleKeyDown} className="space-y-6">
            {/* Question Field */}
            <div>
              <label htmlFor="question" className="block text-sm font-medium text-gray-700 mb-2">
                Question <span className="text-red-500">*</span>
              </label>
              <textarea
                ref={questionRef}
                id="question"
                value={formData.question}
                onChange={(e) => {
                  handleChange('question', e.target.value);
                  autoResize(e.target);
                }}
                placeholder="Enter the question that customers might ask..."
                className={`block w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-1 resize-none ${
                  errors.question
                    ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                    : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                }`}
                rows={3}
                maxLength={1000}
                disabled={saving}
              />
              <div className="mt-1 flex justify-between">
                {errors.question && (
                  <p className="text-sm text-red-600">{errors.question}</p>
                )}
                <p className="text-sm text-gray-500 ml-auto">
                  {formData.question.length}/1000
                </p>
              </div>
            </div>

            {/* Answer Field with WYSIWYG-like features */}
            <div>
              <label htmlFor="answer" className="block text-sm font-medium text-gray-700 mb-2">
                Answer <span className="text-red-500">*</span>
              </label>
              
              {/* Formatting toolbar */}
              <div className="border border-gray-300 rounded-t-md bg-gray-50 px-3 py-2 flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    const textarea = answerRef.current;
                    if (textarea) {
                      const start = textarea.selectionStart;
                      const end = textarea.selectionEnd;
                      const selectedText = formData.answer.substring(start, end);
                      const newText = formData.answer.substring(0, start) + 
                        `**${selectedText}**` + 
                        formData.answer.substring(end);
                      handleChange('answer', newText);
                      setTimeout(() => {
                        textarea.focus();
                        textarea.setSelectionRange(start + 2, end + 2);
                      }, 0);
                    }
                  }}
                  className="px-2 py-1 text-sm bg-white border border-gray-300 rounded hover:bg-gray-50"
                  title="Bold"
                >
                  <strong>B</strong>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const textarea = answerRef.current;
                    if (textarea) {
                      const start = textarea.selectionStart;
                      const end = textarea.selectionEnd;
                      const selectedText = formData.answer.substring(start, end);
                      const newText = formData.answer.substring(0, start) + 
                        `*${selectedText}*` + 
                        formData.answer.substring(end);
                      handleChange('answer', newText);
                      setTimeout(() => {
                        textarea.focus();
                        textarea.setSelectionRange(start + 1, end + 1);
                      }, 0);
                    }
                  }}
                  className="px-2 py-1 text-sm bg-white border border-gray-300 rounded hover:bg-gray-50"
                  title="Italic"
                >
                  <em>I</em>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const textarea = answerRef.current;
                    if (textarea) {
                      const start = textarea.selectionStart;
                      const newText = formData.answer.substring(0, start) + 
                        '\n- ' + 
                        formData.answer.substring(start);
                      handleChange('answer', newText);
                      setTimeout(() => {
                        textarea.focus();
                        textarea.setSelectionRange(start + 3, start + 3);
                      }, 0);
                    }
                  }}
                  className="px-2 py-1 text-sm bg-white border border-gray-300 rounded hover:bg-gray-50"
                  title="Bullet List"
                >
                  •
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const textarea = answerRef.current;
                    if (textarea) {
                      const start = textarea.selectionStart;
                      const selectedText = formData.answer.substring(textarea.selectionStart, textarea.selectionEnd) || 'link text';
                      const newText = formData.answer.substring(0, start) + 
                        `[${selectedText}](https://example.com)` + 
                        formData.answer.substring(textarea.selectionEnd);
                      handleChange('answer', newText);
                      setTimeout(() => {
                        textarea.focus();
                        const linkStart = start + selectedText.length + 3;
                        textarea.setSelectionRange(linkStart, linkStart + 19);
                      }, 0);
                    }
                  }}
                  className="px-2 py-1 text-sm bg-white border border-gray-300 rounded hover:bg-gray-50"
                  title="Link"
                >
                  🔗
                </button>
              </div>

              <textarea
                ref={answerRef}
                id="answer"
                value={formData.answer}
                onChange={(e) => {
                  handleChange('answer', e.target.value);
                  autoResize(e.target);
                }}
                placeholder="Enter the answer... You can use **bold**, *italic*, bullet points, and [links](https://example.com)"
                className={`block w-full px-3 py-2 border-l border-r border-b border-gray-300 rounded-b-md shadow-sm focus:outline-none focus:ring-1 resize-none ${
                  errors.answer
                    ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                    : 'focus:ring-blue-500 focus:border-blue-500'
                }`}
                rows={6}
                maxLength={5000}
                disabled={saving}
              />
              <div className="mt-1 flex justify-between">
                {errors.answer && (
                  <p className="text-sm text-red-600">{errors.answer}</p>
                )}
                <p className="text-sm text-gray-500 ml-auto">
                  {formData.answer.length}/5000
                </p>
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Supports basic Markdown: **bold**, *italic*, bullet points, and links
              </p>
            </div>

            {/* Tags Field */}
            <div>
              <label htmlFor="tags" className="block text-sm font-medium text-gray-700 mb-2">
                Tags
              </label>
              <div className="flex flex-wrap gap-2 mb-2">
                {formData.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center px-2 py-1 text-sm bg-blue-100 text-blue-800 rounded-full"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="ml-1 text-blue-600 hover:text-blue-800"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleTagInputKeyDown}
                  placeholder="Add tags (press Enter or comma to add)"
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                  disabled={saving}
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  disabled={!tagInput.trim() || saving}
                  className="px-3 py-2 bg-gray-100 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Add
                </button>
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Tags help organize and filter your knowledge base
              </p>
            </div>

            {/* Actions */}
            <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200">
              <button
                type="button"
                onClick={onCancel}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? (
                  <span className="flex items-center">
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Saving...
                  </span>
                ) : (
                  item ? 'Update' : 'Create'
                )}
              </button>
            </div>
          </form>

          {/* Keyboard shortcuts help */}
          <div className="mt-4 text-xs text-gray-500 border-t border-gray-200 pt-4">
            <p><strong>Keyboard shortcuts:</strong> Ctrl+Enter to save, Escape to cancel</p>
          </div>
        </div>
      </div>
    </div>
  );
}