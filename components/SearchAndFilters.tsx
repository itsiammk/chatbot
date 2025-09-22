'use client';

import { useState, useCallback } from 'react';
import { KnowledgeFilters } from './KnowledgeBaseManager';

interface SearchAndFiltersProps {
  filters: KnowledgeFilters;
  onFiltersChange: (filters: Partial<KnowledgeFilters>) => void;
  loading: boolean;
}

export function SearchAndFilters({ filters, onFiltersChange, loading }: SearchAndFiltersProps) {
  const [searchInput, setSearchInput] = useState(filters.search);

  // Handle search input with debouncing
  const handleSearchSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    onFiltersChange({ search: searchInput });
  }, [searchInput, onFiltersChange]);

  const handleSearchClear = useCallback(() => {
    setSearchInput('');
    onFiltersChange({ search: '' });
  }, [onFiltersChange]);

  // Handle tag filtering
  const handleTagToggle = useCallback((tag: string) => {
    const newTags = filters.tags.includes(tag)
      ? filters.tags.filter(t => t !== tag)
      : [...filters.tags, tag];
    onFiltersChange({ tags: newTags });
  }, [filters.tags, onFiltersChange]);

  const handleClearAllFilters = useCallback(() => {
    setSearchInput('');
    onFiltersChange({ search: '', tags: [] });
  }, [onFiltersChange]);

  const hasActiveFilters = filters.search || filters.tags.length > 0;

  return (
    <div className="bg-white shadow rounded-lg p-6">
      <div className="space-y-4">
        {/* Search Bar */}
        <form onSubmit={handleSearchSubmit} className="flex space-x-2">
          <div className="flex-1 relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search questions and answers..."
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
              disabled={loading}
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleSearchClear}
                className="absolute inset-y-0 right-0 pr-3 flex items-center"
              >
                <svg className="h-5 w-5 text-gray-400 hover:text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Search
          </button>
        </form>

        {/* Tag Filters */}
        {filters.availableTags.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Filter by tags:
            </label>
            <div className="flex flex-wrap gap-2">
              {filters.availableTags.map((tag) => {
                const isSelected = filters.tags.includes(tag);
                return (
                  <button
                    key={tag}
                    onClick={() => handleTagToggle(tag)}
                    disabled={loading}
                    className={`px-3 py-1 text-sm rounded-full border transition-colors ${
                      isSelected
                        ? 'bg-blue-100 text-blue-800 border-blue-300'
                        : 'bg-gray-100 text-gray-700 border-gray-300 hover:bg-gray-200'
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {tag}
                    {isSelected && (
                      <span className="ml-1">×</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Filters Summary */}
        {hasActiveFilters && (
          <div className="flex items-center justify-between pt-2 border-t border-gray-200">
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <span>Active filters:</span>
              {filters.search && (
                <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded">
                  Search: &quot;{filters.search}&quot;
                </span>
              )}
              {filters.tags.length > 0 && (
                <span className="px-2 py-1 bg-green-100 text-green-800 rounded">
                  {filters.tags.length} tag{filters.tags.length !== 1 ? 's' : ''}
                </span>
              )}
            </div>
            <button
              onClick={handleClearAllFilters}
              disabled={loading}
              className="text-sm text-blue-600 hover:text-blue-800 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Clear all filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}