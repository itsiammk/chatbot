'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/lib/auth-wrapper';
import { useDashboard } from '@/lib/hooks/useDashboard';
import { KnowledgeItemList } from './KnowledgeItemList';
import { KnowledgeItemEditor } from './KnowledgeItemEditor';
import { BulkImportModal } from './BulkImportModal';
import { SearchAndFilters } from './SearchAndFilters';

export interface KnowledgeItem {
  _id: string;
  question: string;
  answer: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeFilters {
  search: string;
  tags: string[];
  availableTags: string[];
}

export interface KnowledgePagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export function KnowledgeBaseManager() {
  const { user } = useAuth();
  const { chatbots } = useDashboard();
  
  // State
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [filters, setFilters] = useState<KnowledgeFilters>({
    search: '',
    tags: [],
    availableTags: [],
  });
  const [pagination, setPagination] = useState<KnowledgePagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Modal states
  const [showEditor, setShowEditor] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [editingItem, setEditingItem] = useState<KnowledgeItem | null>(null);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());

  // Get current chatbot
  const currentChatbot = chatbots.find(bot => bot.isActive) || chatbots[0];

  // Fetch knowledge items
  const fetchItems = useCallback(async (page = 1, search = '', tags: string[] = []) => {
    if (!user || !currentChatbot) return;

    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
      });

      if (search) params.append('search', search);
      if (tags.length > 0) params.append('tags', tags.join(','));

      const response = await fetch(
        `/api/knowledge/${currentChatbot.chatbotId}?${params}`,
        {
          headers: {
            'Authorization': `Bearer ${await user.getIdToken()}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error('Failed to fetch knowledge items');
      }

      const data = await response.json();
      setItems(data.items || []);
      setPagination(data.pagination);
      setFilters(prev => ({
        ...prev,
        search: data.filters.search || '',
        tags: data.filters.tags || [],
        availableTags: data.filters.availableTags || [],
      }));
    } catch (err) {
      console.error('Error fetching knowledge items:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch knowledge items');
    } finally {
      setLoading(false);
    }
  }, [user, currentChatbot, pagination.limit]);

  // Handle search and filter changes
  const handleFiltersChange = useCallback((newFilters: Partial<KnowledgeFilters>) => {
    const updatedFilters = { ...filters, ...newFilters };
    setFilters(updatedFilters);
    fetchItems(1, updatedFilters.search, updatedFilters.tags);
  }, [filters, fetchItems]);

  // Handle pagination
  const handlePageChange = useCallback((page: number) => {
    fetchItems(page, filters.search, filters.tags);
  }, [fetchItems, filters]);

  // Handle item creation/editing
  const handleSaveItem = useCallback(async (itemData: Partial<KnowledgeItem>) => {
    if (!user || !currentChatbot) return false;

    try {
      const isEditing = !!editingItem;
      const url = isEditing 
        ? `/api/knowledge/item/${editingItem._id}`
        : `/api/knowledge/import`;
      
      const method = isEditing ? 'PUT' : 'POST';
      const body = isEditing 
        ? itemData
        : {
            chatbotId: currentChatbot.chatbotId,
            content: JSON.stringify([itemData]),
            format: 'json',
          };

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save item');
      }

      // Refresh the list
      await fetchItems(pagination.page, filters.search, filters.tags);
      setShowEditor(false);
      setEditingItem(null);
      return true;
    } catch (err) {
      console.error('Error saving knowledge item:', err);
      setError(err instanceof Error ? err.message : 'Failed to save item');
      return false;
    }
  }, [user, currentChatbot, editingItem, fetchItems, pagination.page, filters]);

  // Handle item deletion
  const handleDeleteItem = useCallback(async (itemId: string) => {
    if (!user || !confirm('Are you sure you want to delete this item?')) return false;

    try {
      const response = await fetch(`/api/knowledge/item/${itemId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${await user.getIdToken()}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to delete item');
      }

      // Refresh the list
      await fetchItems(pagination.page, filters.search, filters.tags);
      return true;
    } catch (err) {
      console.error('Error deleting knowledge item:', err);
      setError(err instanceof Error ? err.message : 'Failed to delete item');
      return false;
    }
  }, [user, fetchItems, pagination.page, filters]);

  // Handle bulk operations
  const handleBulkDelete = useCallback(async () => {
    if (selectedItems.size === 0 || !confirm(`Delete ${selectedItems.size} selected items?`)) {
      return;
    }

    if (!user) return;

    try {
      const response = await fetch('/api/knowledge/bulk', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await user.getIdToken()}`,
        },
        body: JSON.stringify({
          itemIds: Array.from(selectedItems),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to delete items');
      }

      // Refresh the list
      await fetchItems(pagination.page, filters.search, filters.tags);
      setSelectedItems(new Set());
    } catch (err) {
      console.error('Error deleting items:', err);
      setError(err instanceof Error ? err.message : 'Failed to delete items');
    }
  }, [selectedItems, user, fetchItems, pagination.page, filters]);

  // Handle bulk import success
  const handleBulkImportSuccess = useCallback(() => {
    setShowBulkImport(false);
    fetchItems(1, '', []); // Reset to first page with no filters
  }, [fetchItems]);

  // Initial load
  useEffect(() => {
    if (currentChatbot) {
      fetchItems();
    }
  }, [currentChatbot, fetchItems]);

  if (!currentChatbot) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">No chatbot found. Please create a chatbot first.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Knowledge Base</h1>
          <p className="mt-2 text-gray-600">
            Manage Q&A pairs for <span className="font-medium">{currentChatbot.name}</span>
          </p>
        </div>
        
        <div className="flex space-x-3">
          <button
            onClick={() => setShowBulkImport(true)}
            className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Bulk Import
          </button>
          <button
            onClick={() => {
              setEditingItem(null);
              setShowEditor(true);
            }}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Add Q&A Pair
          </button>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-800">{error}</p>
            </div>
            <div className="ml-auto pl-3">
              <button
                onClick={() => setError(null)}
                className="text-red-400 hover:text-red-600"
              >
                <span className="sr-only">Dismiss</span>
                <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <SearchAndFilters
        filters={filters}
        onFiltersChange={handleFiltersChange}
        loading={loading}
      />

      {/* Bulk Actions */}
      {selectedItems.size > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-blue-800">
              {selectedItems.size} item{selectedItems.size !== 1 ? 's' : ''} selected
            </p>
            <div className="flex space-x-2">
              <button
                onClick={() => setSelectedItems(new Set())}
                className="text-sm text-blue-600 hover:text-blue-800"
              >
                Clear selection
              </button>
              <button
                onClick={handleBulkDelete}
                className="px-3 py-1 bg-red-600 text-white text-sm rounded hover:bg-red-700"
              >
                Delete Selected
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Knowledge Items List */}
      <KnowledgeItemList
        items={items}
        loading={loading}
        pagination={pagination}
        selectedItems={selectedItems}
        onSelectionChange={setSelectedItems}
        onPageChange={handlePageChange}
        onEditItem={(item) => {
          setEditingItem(item);
          setShowEditor(true);
        }}
        onDeleteItem={handleDeleteItem}
      />

      {/* Modals */}
      {showEditor && (
        <KnowledgeItemEditor
          item={editingItem}
          onSave={handleSaveItem}
          onCancel={() => {
            setShowEditor(false);
            setEditingItem(null);
          }}
        />
      )}

      {showBulkImport && currentChatbot && (
        <BulkImportModal
          chatbotId={currentChatbot.chatbotId}
          onSuccess={handleBulkImportSuccess}
          onCancel={() => setShowBulkImport(false)}
        />
      )}
    </div>
  );
}