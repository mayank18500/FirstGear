import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bookmark,
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';

const DENSITY_MAP = {
  compact: {
    cell: 'px-3 py-1.5 text-xs',
    head: 'px-3 py-2 text-[11px]',
    label: 'Compact',
  },
  standard: {
    cell: 'px-3.5 py-2.5 text-[13px]',
    head: 'px-3.5 py-2.5 text-[11px]',
    label: 'Standard',
  },
  comfortable: {
    cell: 'px-4 py-3.5 text-sm',
    head: 'px-4 py-3 text-[11px]',
    label: 'Comfortable',
  },
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function getValue(row, col) {
  if (typeof col.accessor === 'function') return col.accessor(row);
  if (typeof col.accessor === 'string') {
    return col.accessor.split('.').reduce((acc, part) => (acc == null ? undefined : acc[part]), row);
  }
  return row?.[col.id];
}

function compareValues(a, b) {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  const numA = Number(a);
  const numB = Number(b);
  if (a !== '' && b !== '' && !Number.isNaN(numA) && !Number.isNaN(numB)) {
    return numA - numB;
  }
  const dateA = typeof a === 'string' && /^\d{4}-\d{2}-\d{2}/.test(a) ? Date.parse(a) : NaN;
  const dateB = typeof b === 'string' && /^\d{4}-\d{2}-\d{2}/.test(b) ? Date.parse(b) : NaN;
  if (!Number.isNaN(dateA) && !Number.isNaN(dateB)) return dateA - dateB;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

function useOutsideClick(ref, handler, active) {
  useEffect(() => {
    if (!active) return undefined;
    const listener = (e) => {
      if (ref.current && !ref.current.contains(e.target)) handler();
    };
    document.addEventListener('mousedown', listener);
    return () => document.removeEventListener('mousedown', listener);
  }, [ref, handler, active]);
}

export default function DataTable({
  tableId,
  columns,
  data = [],
  rowKey = 'id',
  loading = false,
  error = null,
  onRetry = null,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  emptyAction = null,
  onRowClick = null,
  freezeFirstColumn = true,
  selectable = false,
  bulkActions = null,
  searchPlaceholder = 'Search records...',
  // Optional controlled server-side search & pagination
  serverSide = false,
  searchValue = undefined,
  onSearchChange = null,
  serverFilters = null,
  onServerFilterChange = null,
  serverPagination = null, // { page, totalPages, total, limit, onPageChange, onLimitChange }
  defaultPageSize = 25,
  maxHeight = 'max-h-[calc(100vh-300px)]',
  toolbarExtra = null,
}) {
  const storagePrefix = `fg_dt_${tableId}`;
  const initialHidden = useMemo(
    () => columns.filter((c) => c.defaultHidden).map((c) => c.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tableId]
  );

  const [density, setDensity] = useState(() => readStorage(`${storagePrefix}_density`, 'standard'));
  const [hiddenCols, setHiddenCols] = useState(() => readStorage(`${storagePrefix}_hidden`, initialHidden));
  const [colWidths, setColWidths] = useState(() => readStorage(`${storagePrefix}_widths`, {}));
  const [savedViews, setSavedViews] = useState(() => readStorage(`${storagePrefix}_views`, []));

  const [localSearch, setLocalSearch] = useState('');
  const [localFilters, setLocalFilters] = useState({});
  const [sorts, setSorts] = useState([]); // [{ id, dir: 'asc' | 'desc' }]
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [selectedIds, setSelectedIds] = useState(() => new Set());

  const [showFilters, setShowFilters] = useState(false);
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);
  const [showViewsMenu, setShowViewsMenu] = useState(false);
  const [newViewName, setNewViewName] = useState('');
  const [isScrolledX, setIsScrolledX] = useState(false);

  const colsMenuRef = useRef(null);
  const viewsMenuRef = useRef(null);
  const scrollContainerRef = useRef(null);

  useOutsideClick(colsMenuRef, () => setShowColumnsMenu(false), showColumnsMenu);
  useOutsideClick(viewsMenuRef, () => setShowViewsMenu(false), showViewsMenu);

  const search = searchValue !== undefined ? searchValue : localSearch;
  const activeFilters = serverFilters || localFilters;

  const setSearch = (val) => {
    if (onSearchChange) onSearchChange(val);
    else setLocalSearch(val);
    setPage(1);
  };

  const setFilterValue = (colId, val) => {
    if (onServerFilterChange) {
      onServerFilterChange(colId, val);
    } else {
      setLocalFilters((prev) => {
        const next = { ...prev };
        if (val === '' || val === null || val === undefined) delete next[colId];
        else next[colId] = val;
        return next;
      });
    }
    setPage(1);
  };

  const clearAllFilters = () => {
    setSearch('');
    if (onServerFilterChange) {
      columns.forEach((c) => {
        if (c.filter) onServerFilterChange(c.id, '');
      });
    } else {
      setLocalFilters({});
    }
    setSorts([]);
    setPage(1);
  };

  // Persist user preferences
  useEffect(() => {
    writeStorage(`${storagePrefix}_density`, density);
  }, [storagePrefix, density]);
  useEffect(() => {
    writeStorage(`${storagePrefix}_hidden`, hiddenCols);
  }, [storagePrefix, hiddenCols]);
  useEffect(() => {
    writeStorage(`${storagePrefix}_widths`, colWidths);
  }, [storagePrefix, colWidths]);
  useEffect(() => {
    writeStorage(`${storagePrefix}_views`, savedViews);
  }, [storagePrefix, savedViews]);

  const filterableColumns = useMemo(() => columns.filter((c) => Boolean(c.filter)), [columns]);
  const visibleColumns = useMemo(
    () => columns.filter((c) => !hiddenCols.includes(c.id)),
    [columns, hiddenCols]
  );

  const getRowId = useCallback(
    (row, idx) => (typeof rowKey === 'function' ? rowKey(row) : row?.[rowKey] ?? idx),
    [rowKey]
  );

  // Client-side search + column filters
  const filteredRows = useMemo(() => {
    if (serverSide) return data;
    let rows = data;

    const q = search.trim().toLowerCase();
    if (q) {
      rows = rows.filter((row) =>
        columns.some((col) => {
          if (col.searchable === false) return false;
          const v = getValue(row, col);
          return v != null && String(v).toLowerCase().includes(q);
        })
      );
    }

    const filterEntries = Object.entries(localFilters);
    if (filterEntries.length > 0) {
      rows = rows.filter((row) =>
        filterEntries.every(([colId, filterVal]) => {
          const col = columns.find((c) => c.id === colId);
          if (!col) return true;
          const raw = getValue(row, col);
          if (col.filter?.type === 'select') {
            return String(raw ?? '').toUpperCase() === String(filterVal).toUpperCase();
          }
          if (col.filter?.type === 'date') {
            return String(raw ?? '').slice(0, 10) === String(filterVal);
          }
          return String(raw ?? '').toLowerCase().includes(String(filterVal).toLowerCase());
        })
      );
    }

    return rows;
  }, [data, columns, search, localFilters, serverSide]);

  // Multi-column sorting (always applies to current dataset, including current server page)
  const sortedRows = useMemo(() => {
    if (sorts.length === 0) return filteredRows;
    const copy = [...filteredRows];
    copy.sort((ra, rb) => {
      for (const s of sorts) {
        const col = columns.find((c) => c.id === s.id);
        if (!col) continue;
        const cmp = compareValues(getValue(ra, col), getValue(rb, col));
        if (cmp !== 0) return s.dir === 'asc' ? cmp : -cmp;
      }
      return 0;
    });
    return copy;
  }, [filteredRows, sorts, columns]);

  // Pagination
  const totalCount = serverPagination ? serverPagination.total : sortedRows.length;
  const activeLimit = serverPagination ? serverPagination.limit || pageSize : pageSize;
  const totalPages = serverPagination
    ? Math.max(1, serverPagination.totalPages || 1)
    : Math.max(1, Math.ceil(sortedRows.length / activeLimit));
  const currentPage = serverPagination ? serverPagination.page : Math.min(page, totalPages);

  const pagedRows = useMemo(() => {
    if (serverPagination) return sortedRows;
    const start = (currentPage - 1) * activeLimit;
    return sortedRows.slice(start, start + activeLimit);
  }, [sortedRows, serverPagination, currentPage, activeLimit]);

  const handleSort = (col, shiftKey) => {
    if (col.sortable === false) return;
    setSorts((prev) => {
      const existing = prev.find((s) => s.id === col.id);
      if (shiftKey) {
        if (!existing) return [...prev, { id: col.id, dir: 'asc' }];
        if (existing.dir === 'asc') {
          return prev.map((s) => (s.id === col.id ? { ...s, dir: 'desc' } : s));
        }
        return prev.filter((s) => s.id !== col.id);
      }
      if (!existing) return [{ id: col.id, dir: 'asc' }];
      if (existing.dir === 'asc') return [{ id: col.id, dir: 'desc' }];
      return [];
    });
  };

  // Column resize pointer handling
  const startResize = (e, col) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const headerEl = e.currentTarget.parentElement;
    const startWidth = colWidths[col.id] || col.width || headerEl?.offsetWidth || 160;

    const onMove = (ev) => {
      const nextWidth = Math.max(col.minWidth || 80, Math.min(640, startWidth + (ev.clientX - startX)));
      setColWidths((prev) => ({ ...prev, [col.id]: nextWidth }));
    };

    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };

  // Row selection
  const pageIds = useMemo(() => pagedRows.map((r, i) => getRowId(r, i)), [pagedRows, getRowId]);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const someOnPageSelected = pageIds.some((id) => selectedIds.has(id)) && !allOnPageSelected;

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        pageIds.forEach((id) => next.delete(id));
      } else {
        pageIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const toggleSelectRow = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedRows = useMemo(
    () => sortedRows.filter((r, i) => selectedIds.has(getRowId(r, i))),
    [sortedRows, selectedIds, getRowId]
  );

  // Saved filter views
  const handleSaveView = (e) => {
    e.preventDefault();
    const trimmed = newViewName.trim();
    if (!trimmed) return;
    const view = {
      id: `${Date.now()}`,
      name: trimmed,
      search,
      filters: { ...activeFilters },
      sorts: [...sorts],
      hiddenCols: [...hiddenCols],
      density,
    };
    setSavedViews((prev) => [view, ...prev.filter((v) => v.name !== trimmed)]);
    setNewViewName('');
  };

  const applyView = (view) => {
    setSearch(view.search || '');
    if (onServerFilterChange) {
      filterableColumns.forEach((c) => {
        onServerFilterChange(c.id, view.filters?.[c.id] || '');
      });
    } else {
      setLocalFilters(view.filters || {});
    }
    setSorts(view.sorts || []);
    setHiddenCols(view.hiddenCols || []);
    if (view.density && DENSITY_MAP[view.density]) setDensity(view.density);
    setShowViewsMenu(false);
    setPage(1);
  };

  const deleteView = (viewId) => {
    setSavedViews((prev) => prev.filter((v) => v.id !== viewId));
  };

  const resetLayout = () => {
    setHiddenCols(initialHidden);
    setColWidths({});
    setDensity('standard');
    setSorts([]);
  };

  const activeFilterCount = Object.values(activeFilters).filter(
    (v) => v !== '' && v !== null && v !== undefined
  ).length;
  const densityStyles = DENSITY_MAP[density] || DENSITY_MAP.standard;
  const startIndex = totalCount === 0 ? 0 : (currentPage - 1) * activeLimit + 1;
  const endIndex = Math.min(totalCount, currentPage * activeLimit);

  const handleScroll = (e) => {
    setIsScrolledX(e.currentTarget.scrollLeft > 2);
  };

  const goToPage = (nextPage) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    if (serverPagination?.onPageChange) serverPagination.onPageChange(clamped);
    else setPage(clamped);
  };

  const changePageSize = (nextSize) => {
    if (serverPagination?.onLimitChange) {
      serverPagination.onLimitChange(nextSize);
      serverPagination.onPageChange?.(1);
    } else {
      setPageSize(nextSize);
      setPage(1);
    }
  };

  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-surface">
      {/* Toolbar */}
      <div className="flex flex-col gap-2.5 border-b border-slate-100 bg-white px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full rounded-md border border-slate-200 bg-slate-50/60 py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-brand-600 focus:bg-white"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {filterableColumns.length > 0 && (
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                showFilters || activeFilterCount > 0
                  ? 'border-brand-200 bg-brand-50 text-brand-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="rounded bg-brand-600 px-1.5 py-0.2 text-[10px] font-semibold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
          )}

          {(activeFilterCount > 0 || search || sorts.length > 0) && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-navy-900"
            >
              <X className="h-3 w-3" />
              <span>Clear</span>
            </button>
          )}

          {toolbarExtra}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Density toggle */}
          <div
            className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5"
            role="group"
            aria-label="Table density"
          >
            {Object.entries(DENSITY_MAP).map(([key, cfg]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDensity(key)}
                title={`${cfg.label} density`}
                className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                  density === key
                    ? 'bg-white text-navy-900 shadow-sm'
                    : 'text-slate-500 hover:text-navy-900'
                }`}
              >
                {cfg.label[0]}
              </button>
            ))}
          </div>

          {/* Saved Views */}
          <div className="relative" ref={viewsMenuRef}>
            <button
              type="button"
              onClick={() => setShowViewsMenu((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Views</span>
              {savedViews.length > 0 && (
                <span className="rounded bg-slate-100 px-1 text-[10px] font-semibold text-slate-600">
                  {savedViews.length}
                </span>
              )}
            </button>
            {showViewsMenu && (
              <div className="absolute right-0 z-40 mt-1.5 w-64 rounded-lg border border-slate-200 bg-white p-2.5 shadow-popover">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Saved Filter Views
                </p>
                <form onSubmit={handleSaveView} className="mb-2 flex gap-1.5">
                  <input
                    value={newViewName}
                    onChange={(e) => setNewViewName(e.target.value)}
                    placeholder="View name..."
                    className="min-w-0 flex-1 rounded-md border border-slate-200 px-2 py-1 text-xs"
                  />
                  <button
                    type="submit"
                    aria-label="Save current view"
                    className="inline-flex items-center rounded-md bg-brand-600 px-2 py-1 text-xs font-medium text-white hover:bg-brand-700"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                  </button>
                </form>
                {savedViews.length === 0 ? (
                  <p className="py-2 text-center text-xs text-slate-400">
                    No saved views yet.
                  </p>
                ) : (
                  <ul className="max-h-48 space-y-1 overflow-y-auto">
                    {savedViews.map((view) => (
                      <li
                        key={view.id}
                        className="flex items-center justify-between gap-1 rounded-md px-2 py-1.5 hover:bg-slate-50"
                      >
                        <button
                          type="button"
                          onClick={() => applyView(view)}
                          className="min-w-0 flex-1 truncate text-left text-xs font-medium text-navy-900"
                        >
                          {view.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteView(view.id)}
                          aria-label={`Delete view ${view.name}`}
                          className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Column Visibility */}
          <div className="relative" ref={colsMenuRef}>
            <button
              type="button"
              onClick={() => setShowColumnsMenu((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <Columns3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Columns</span>
            </button>
            {showColumnsMenu && (
              <div className="absolute right-0 z-40 mt-1.5 w-56 rounded-lg border border-slate-200 bg-white p-2.5 shadow-popover">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Visible Columns
                  </p>
                  <button
                    type="button"
                    onClick={resetLayout}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-600 hover:text-brand-700"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                </div>
                <ul className="max-h-60 space-y-1 overflow-y-auto">
                  {columns.map((col) => {
                    const checked = !hiddenCols.includes(col.id);
                    const disabled = col.hideable === false || (checked && visibleColumns.length === 1);
                    return (
                      <li key={col.id}>
                        <label className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs text-slate-700 hover:bg-slate-50">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={disabled}
                            onChange={() =>
                              setHiddenCols((prev) =>
                                prev.includes(col.id)
                                  ? prev.filter((id) => id !== col.id)
                                  : [...prev, col.id]
                              )
                            }
                            className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
                          />
                          <span className="truncate">{col.label}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Column-specific Filters Row */}
      {showFilters && filterableColumns.length > 0 && (
        <div className="flex flex-wrap items-end gap-3 border-b border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
          {filterableColumns.map((col) => (
            <div key={col.id} className="min-w-[140px]">
              <label className="mb-1 block text-[11px] font-medium text-slate-500">
                {col.label}
              </label>
              {col.filter.type === 'select' ? (
                <select
                  value={activeFilters[col.id] || ''}
                  onChange={(e) => setFilterValue(col.id, e.target.value)}
                  className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
                >
                  <option value="">All</option>
                  {col.filter.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={col.filter.type === 'date' ? 'date' : 'text'}
                  value={activeFilters[col.id] || ''}
                  onChange={(e) => setFilterValue(col.id, e.target.value)}
                  placeholder={col.filter.placeholder || `Filter ${col.label.toLowerCase()}...`}
                  className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Bulk Action Bar */}
      {selectable && selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-200 bg-brand-50 px-3.5 py-2 text-xs">
          <div className="flex items-center gap-2 font-medium text-brand-800">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>
              {selectedIds.size} row{selectedIds.size === 1 ? '' : 's'} selected
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {typeof bulkActions === 'function'
              ? bulkActions(selectedRows, () => setSelectedIds(new Set()))
              : bulkActions}
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="rounded-md px-2 py-1 font-medium text-brand-700 hover:bg-brand-100"
            >
              Clear selection
            </button>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="flex items-center justify-between gap-3 border-b border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="shrink-0 rounded-md border border-rose-200 bg-white px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Scrollable Data Grid */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className={`enterprise-scroll w-full overflow-auto ${maxHeight}`}
      >
        <table className="w-full min-w-max border-separate border-spacing-0 text-left">
          <thead className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur-sm">
            <tr>
              {selectable && (
                <th
                  className={`sticky left-0 z-30 w-10 border-b border-slate-200 bg-slate-50 px-3 py-2 ${
                    !freezeFirstColumn && isScrolledX ? 'frozen-col-shadow' : ''
                  }`}
                >
                  <input
                    type="checkbox"
                    aria-label="Select all rows on page"
                    checked={allOnPageSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someOnPageSelected;
                    }}
                    onChange={toggleSelectAll}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
                  />
                </th>
              )}
              {visibleColumns.map((col, colIndex) => {
                const isFrozen = freezeFirstColumn && colIndex === 0;
                const sortIdx = sorts.findIndex((s) => s.id === col.id);
                const sortInfo = sortIdx >= 0 ? sorts[sortIdx] : null;
                const width = colWidths[col.id] || col.width;
                const alignClass =
                  col.align === 'right'
                    ? 'text-right'
                    : col.align === 'center'
                      ? 'text-center'
                      : 'text-left';

                return (
                  <th
                    key={col.id}
                    style={width ? { width: `${width}px`, minWidth: `${col.minWidth || 80}px`, maxWidth: `${width}px` } : { minWidth: `${col.minWidth || 100}px` }}
                    className={`group relative select-none whitespace-nowrap border-b border-slate-200 bg-slate-50 font-semibold uppercase tracking-wider text-slate-500 ${densityStyles.head} ${alignClass} ${
                      isFrozen
                        ? `sticky z-30 ${selectable ? 'left-10' : 'left-0'} ${isScrolledX ? 'frozen-col-shadow' : 'border-r border-slate-200/80'}`
                        : ''
                    }`}
                  >
                    {col.sortable !== false ? (
                      <button
                        type="button"
                        onClick={(e) => handleSort(col, e.shiftKey)}
                        title="Click to sort (Shift+Click for multi-column sort)"
                        className={`inline-flex max-w-full items-center gap-1 hover:text-navy-900 ${
                          col.align === 'right' ? 'flex-row-reverse' : ''
                        }`}
                      >
                        <span className="truncate">{col.label}</span>
                        {sortInfo ? (
                          <span className="inline-flex shrink-0 items-center text-brand-600">
                            {sortInfo.dir === 'asc' ? (
                              <ArrowUp className="h-3 w-3" />
                            ) : (
                              <ArrowDown className="h-3 w-3" />
                            )}
                            {sorts.length > 1 && (
                              <span className="ml-0.5 text-[9px] font-bold">{sortIdx + 1}</span>
                            )}
                          </span>
                        ) : (
                          <ArrowUpDown className="h-3 w-3 shrink-0 text-slate-300 opacity-0 transition-opacity group-hover:opacity-100" />
                        )}
                      </button>
                    ) : (
                      <span className="truncate">{col.label}</span>
                    )}

                    {/* Resize Handle */}
                    <span
                      role="separator"
                      aria-orientation="vertical"
                      onMouseDown={(e) => startResize(e, col)}
                      className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize transition-colors hover:bg-brand-500/40"
                    />
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="bg-white">
            {loading ? (
              Array.from({ length: Math.min(6, activeLimit) }).map((_, rIdx) => (
                <tr key={`skeleton-${rIdx}`}>
                  {selectable && (
                    <td className="border-b border-slate-100 px-3 py-3">
                      <div className="h-3.5 w-3.5 animate-pulse rounded bg-slate-200" />
                    </td>
                  )}
                  {visibleColumns.map((col) => (
                    <td key={col.id} className={`border-b border-slate-100 ${densityStyles.cell}`}>
                      <div className="h-3.5 w-3/4 animate-pulse rounded bg-slate-200/80" />
                    </td>
                  ))}
                </tr>
              ))
            ) : pagedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={visibleColumns.length + (selectable ? 1 : 0)}
                  className="px-6 py-12 text-center"
                >
                  <p className="text-sm font-medium text-navy-900">{emptyTitle}</p>
                  <p className="mt-1 text-xs text-slate-500">{emptyDescription}</p>
                  {emptyAction && <div className="mt-4 flex justify-center">{emptyAction}</div>}
                </td>
              </tr>
            ) : (
              pagedRows.map((row, rowIdx) => {
                const id = getRowId(row, rowIdx);
                const isSelected = selectedIds.has(id);

                return (
                  <tr
                    key={id}
                    onClick={(e) => {
                      if (!onRowClick) return;
                      if (e.target.closest('button, a, input, select, textarea, label')) return;
                      onRowClick(row);
                    }}
                    className={`group transition-colors ${
                      onRowClick ? 'cursor-pointer' : ''
                    } ${isSelected ? 'bg-brand-50/40' : 'hover:bg-slate-50/90'}`}
                  >
                    {selectable && (
                      <td
                        className={`sticky left-0 z-10 border-b border-slate-100 px-3 ${
                          isSelected ? 'bg-brand-50/70' : 'bg-white group-hover:bg-slate-50'
                        } ${!freezeFirstColumn && isScrolledX ? 'frozen-col-shadow' : ''}`}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select row ${id}`}
                          checked={isSelected}
                          onChange={() => toggleSelectRow(id)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
                        />
                      </td>
                    )}
                    {visibleColumns.map((col, colIndex) => {
                      const isFrozen = freezeFirstColumn && colIndex === 0;
                      const width = colWidths[col.id] || col.width;
                      const raw = getValue(row, col);
                      const tooltip =
                        col.tooltip
                          ? col.tooltip(row)
                          : typeof raw === 'string' || typeof raw === 'number'
                            ? String(raw)
                            : undefined;
                      const alignClass =
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-left';

                      return (
                        <td
                          key={col.id}
                          title={tooltip}
                          style={width ? { width: `${width}px`, maxWidth: `${width}px` } : undefined}
                          className={`border-b border-slate-100 align-middle text-slate-700 ${densityStyles.cell} ${alignClass} ${
                            col.mono ? 'font-mono text-xs tabular-nums' : ''
                          } ${col.numeric ? 'tabular-nums' : ''} ${
                            isFrozen
                              ? `sticky z-10 ${selectable ? 'left-10' : 'left-0'} ${
                                  isSelected ? 'bg-brand-50/70' : 'bg-white group-hover:bg-slate-50'
                                } ${isScrolledX ? 'frozen-col-shadow' : 'border-r border-slate-100'}`
                              : ''
                          }`}
                        >
                          <div className={col.noTruncate ? '' : 'truncate'}>
                            {col.render ? col.render(row, raw) : raw ?? '—'}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50/50 px-3.5 py-2 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="tabular-nums">
            Showing <strong className="font-medium text-navy-900">{startIndex}–{endIndex}</strong> of{' '}
            <strong className="font-medium text-navy-900">{totalCount}</strong>
          </span>
          <label className="hidden items-center gap-1.5 sm:inline-flex">
            <span>Rows:</span>
            <select
              value={activeLimit}
              onChange={(e) => changePageSize(Number(e.target.value))}
              className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-navy-900"
            >
              {[10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-1.5">
          {sorts.length > 0 && (
            <span className="mr-2 hidden text-[11px] text-slate-400 md:inline">
              Sorted by {sorts.map((s) => `${columns.find((c) => c.id === s.id)?.label || s.id} (${s.dir})`).join(', ')}
            </span>
          )}
          <span className="mr-1 tabular-nums">
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => goToPage(currentPage - 1)}
            aria-label="Previous page"
            className="rounded-md border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => goToPage(currentPage + 1)}
            aria-label="Next page"
            className="rounded-md border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

