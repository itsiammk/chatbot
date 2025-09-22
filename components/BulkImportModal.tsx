'use client';

import { useState, useCallback, useRef } from 'react';
import { useAuth } from '@/lib/auth-wrapper';

interface BulkImportModalProps {
  chatbotId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

interface ImportPreviewItem {
  question: string;
  answer: string;
  tags?: string[];
}

interface ImportResult {
  imported: number;
  total: number;
  errors?: string[];
}

export function BulkImportModal({ chatbotId, onSuccess, onCancel }: BulkImportModalProps) {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [step, setStep] = useState<'input' | 'preview' | 'importing' | 'result'>('input');
  const [importMethod, setImportMethod] = useState<'text' | 'csv' | 'file'>('text');
  const [textContent, setTextContent] = useState('');
  const [csvMapping, setCsvMapping] = useState({
    questionColumn: 'question',
    answerColumn: 'answer',
    tagsColumn: 'tags',
  });
  const [previewItems, setPreviewItems] = useState<ImportPreviewItem[]>([]);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Handle file upload
  const handleFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      setTextContent(content);
      
      // Auto-detect format and generate preview
      if (file.name.endsWith('.csv')) {
        setImportMethod('csv');
        generatePreview(content, 'csv');
      } else if (file.name.endsWith('.json')) {
        try {
          JSON.parse(content);
          generatePreview(content, 'json');
        } catch {
          setError('Invalid JSON file');
        }
      } else {
        setImportMethod('text');
        generatePreview(content, 'text');
      }
    };
    reader.readAsText(file);
  }, []);

  // Generate preview of items to be imported
  const generatePreview = useCallback(async (content: string, format: 'text' | 'csv' | 'json') => {
    if (!content.trim()) {
      setPreviewItems([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/knowledge/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user?.getIdToken()}`,
        },
        body: JSON.stringify({
          chatbotId,
          content,
          format,
          preview: true, // This would be a flag to just parse without saving
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate preview');
      }

      const data = await response.json();
      
      // For preview, we'll parse locally to avoid hitting the API
      let items: ImportPreviewItem[] = [];
      
      switch (format) {
        case 'text':
          items = parseTextContent(content);
          break;
        case 'csv':
          items = parseCsvContent(content);
          break;
        case 'json':
          items = parseJsonContent(content);
          break;
      }
      
      setPreviewItems(items.slice(0, 10)); // Show first 10 for preview
      setStep('preview');
    } catch (err) {
      console.error('Preview generation error:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate preview');
    } finally {
      setLoading(false);
    }
  }, [user, chatbotId]);

  // Parse content locally for preview (simplified versions)
  const parseTextContent = (content: string): ImportPreviewItem[] => {
    const items: ImportPreviewItem[] = [];
    const sections = content.split(/\n\s*\n/).filter(section => section.trim());
    
    for (const section of sections) {
      const lines = section.split('\n').map(line => line.trim()).filter(line => line);
      
      if (lines.length >= 2) {
        const question = lines[0].replace(/^Q:?\s*/i, '').trim();
        const answer = lines.slice(1).join('\n').replace(/^A:?\s*/i, '').trim();
        
        if (question && answer) {
          items.push({ question, answer });
        }
      }
    }
    
    return items;
  };

  const parseCsvContent = (content: string): ImportPreviewItem[] => {
    const lines = content.split('\n').filter(line => line.trim());
    if (lines.length < 2) return [];
    
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    const items: ImportPreviewItem[] = [];
    
    for (let i = 1; i < Math.min(11, lines.length); i++) {
      const values = lines[i].split(',').map(v => v.trim());
      const questionIndex = headers.findIndex(h => h.includes('question') || h.includes('q'));
      const answerIndex = headers.findIndex(h => h.includes('answer') || h.includes('a'));
      
      if (questionIndex >= 0 && answerIndex >= 0 && values[questionIndex] && values[answerIndex]) {
        items.push({
          question: values[questionIndex],
          answer: values[answerIndex],
        });
      }
    }
    
    return items;
  };

  const parseJsonContent = (content: string): ImportPreviewItem[] => {
    try {
      const data = JSON.parse(content);
      if (Array.isArray(data)) {
        return data.slice(0, 10).filter(item => item.question && item.answer);
      } else if (data.question && data.answer) {
        return [data];
      }
    } catch {
      // Ignore parsing errors for preview
    }
    return [];
  };

  // Handle import execution
  const handleImport = useCallback(async () => {
    if (!user) return;

    setStep('importing');
    setError(null);

    try {
      const response = await fetch('/api/knowledge/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`,
        },
        body: JSON.stringify({
          chatbotId,
          content: textContent,
          format: importMethod === 'file' ? 'csv' : importMethod,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Import failed');
      }

      const result = await response.json();
      setImportResult(result);
      setStep('result');
    } catch (err) {
      console.error('Import error:', err);
      setError(err instanceof Error ? err.message : 'Import failed');
      setStep('preview');
    }
  }, [user, chatbotId, textContent, importMethod]);

  // Reset form
  const handleReset = () => {
    setStep('input');
    setTextContent('');
    setPreviewItems([]);
    setImportResult(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
      <div className="relative top-20 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-md bg-white">
        <div className="mt-3">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-medium text-gray-900">
              Bulk Import Knowledge Base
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

          {/* Progress Steps */}
          <div className="mb-8">
            <div className="flex items-center">
              {['Input', 'Preview', 'Import'].map((stepName, index) => {
                const stepNumber = index + 1;
                const isActive = (step === 'input' && stepNumber === 1) ||
                                (step === 'preview' && stepNumber === 2) ||
                                (['importing', 'result'].includes(step) && stepNumber === 3);
                const isCompleted = (step === 'preview' && stepNumber === 1) ||
                                   (['importing', 'result'].includes(step) && stepNumber <= 2) ||
                                   (step === 'result' && stepNumber === 3);

                return (
                  <div key={stepName} className="flex items-center">
                    <div className={`flex items-center justify-center w-8 h-8 rounded-full border-2 ${
                      isCompleted ? 'bg-blue-600 border-blue-600 text-white' :
                      isActive ? 'border-blue-600 text-blue-600' :
                      'border-gray-300 text-gray-500'
                    }`}>
                      {isCompleted ? '✓' : stepNumber}
                    </div>
                    <span className={`ml-2 text-sm font-medium ${
                      isActive ? 'text-blue-600' : 'text-gray-500'
                    }`}>
                      {stepName}
                    </span>
                    {index < 2 && (
                      <div className={`w-16 h-0.5 mx-4 ${
                        isCompleted ? 'bg-blue-600' : 'bg-gray-300'
                      }`} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Error Display */}
          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-md p-4">
              <div className="flex">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="ml-3">
                  <p className="text-sm text-red-800">{error}</p>
                </div>
              </div>
            </div>
          )}

          {/* Step Content */}
          {step === 'input' && (
            <div className="space-y-6">
              {/* Import Method Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Choose import method:
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <button
                    onClick={() => setImportMethod('text')}
                    className={`p-4 border-2 rounded-lg text-left ${
                      importMethod === 'text' ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                    }`}
                  >
                    <h4 className="font-medium">Paste Text</h4>
                    <p className="text-sm text-gray-600 mt-1">
                      Paste Q&A pairs separated by blank lines
                    </p>
                  </button>
                  <button
                    onClick={() => setImportMethod('csv')}
                    className={`p-4 border-2 rounded-lg text-left ${
                      importMethod === 'csv' ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                    }`}
                  >
                    <h4 className="font-medium">CSV Format</h4>
                    <p className="text-sm text-gray-600 mt-1">
                      Upload or paste CSV with question/answer columns
                    </p>
                  </button>
                  <button
                    onClick={() => setImportMethod('file')}
                    className={`p-4 border-2 rounded-lg text-left ${
                      importMethod === 'file' ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                    }`}
                  >
                    <h4 className="font-medium">Upload File</h4>
                    <p className="text-sm text-gray-600 mt-1">
                      Upload CSV, JSON, or text file
                    </p>
                  </button>
                </div>
              </div>

              {/* Content Input */}
              {importMethod === 'file' ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Upload File
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.json,.txt"
                    onChange={handleFileUpload}
                    className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  />
                  <p className="mt-1 text-sm text-gray-500">
                    Supported formats: CSV, JSON, TXT
                  </p>
                </div>
              ) : (
                <div>
                  <label htmlFor="content" className="block text-sm font-medium text-gray-700 mb-2">
                    {importMethod === 'csv' ? 'CSV Content' : 'Text Content'}
                  </label>
                  <textarea
                    id="content"
                    value={textContent}
                    onChange={(e) => setTextContent(e.target.value)}
                    placeholder={
                      importMethod === 'csv'
                        ? 'question,answer,tags\n"How do I reset my password?","Click on forgot password...","account,password"\n"What are your hours?","We are open 9-5 Monday-Friday","hours,schedule"'
                        : 'Q: How do I reset my password?\nA: Click on the "Forgot Password" link on the login page and follow the instructions.\n\nQ: What are your business hours?\nA: We are open Monday through Friday, 9 AM to 5 PM EST.'
                    }
                    className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                    rows={12}
                  />
                  <p className="mt-1 text-sm text-gray-500">
                    {importMethod === 'csv'
                      ? 'Include headers in the first row. Common column names: question, answer, tags'
                      : 'Separate Q&A pairs with blank lines. Use "Q:" and "A:" prefixes (optional)'
                    }
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-end space-x-3">
                <button
                  onClick={onCancel}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => generatePreview(textContent, importMethod === 'file' ? 'csv' : importMethod)}
                  disabled={!textContent.trim() || loading}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Generating Preview...' : 'Preview Import'}
                </button>
              </div>
            </div>
          )}

          {step === 'preview' && (
            <div className="space-y-6">
              <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
                <p className="text-sm text-blue-800">
                  Preview of items to be imported (showing first 10):
                </p>
              </div>

              {/* Preview Items */}
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {previewItems.map((item, index) => (
                  <div key={index} className="border border-gray-200 rounded-lg p-4">
                    <div className="mb-2">
                      <span className="text-sm font-medium text-gray-500">Question:</span>
                      <p className="text-gray-900">{item.question}</p>
                    </div>
                    <div className="mb-2">
                      <span className="text-sm font-medium text-gray-500">Answer:</span>
                      <p className="text-gray-900">{item.answer}</p>
                    </div>
                    {item.tags && item.tags.length > 0 && (
                      <div>
                        <span className="text-sm font-medium text-gray-500">Tags:</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {item.tags.map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded-full"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {previewItems.length === 0 && (
                <div className="text-center py-8">
                  <p className="text-gray-500">No valid Q&A pairs found in the content.</p>
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-between">
                <button
                  onClick={handleReset}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Back to Input
                </button>
                <div className="space-x-3">
                  <button
                    onClick={onCancel}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleImport}
                    disabled={previewItems.length === 0}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Import {previewItems.length} Items
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 'importing' && (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-4 text-lg font-medium text-gray-900">Importing knowledge items...</p>
              <p className="text-gray-600">This may take a few moments</p>
            </div>
          )}

          {step === 'result' && importResult && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100">
                  <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="mt-2 text-lg font-medium text-gray-900">Import Complete!</h3>
                <p className="mt-1 text-sm text-gray-600">
                  Successfully imported {importResult.imported} out of {importResult.total} items
                </p>
              </div>

              {importResult.errors && importResult.errors.length > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
                  <h4 className="text-sm font-medium text-yellow-800 mb-2">
                    Some items had issues:
                  </h4>
                  <ul className="text-sm text-yellow-700 space-y-1">
                    {importResult.errors.slice(0, 10).map((error, index) => (
                      <li key={index}>• {error}</li>
                    ))}
                    {importResult.errors.length > 10 && (
                      <li>• ... and {importResult.errors.length - 10} more</li>
                    )}
                  </ul>
                </div>
              )}

              <div className="flex justify-center space-x-3">
                <button
                  onClick={handleReset}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Import More
                </button>
                <button
                  onClick={onSuccess}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}