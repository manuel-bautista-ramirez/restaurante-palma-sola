'use client';

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Icon from '@/components/ui/Icon';

export interface SelectOption {
  value: string | number;
  label: string;
  icon?: string;
  badge?: string;
  count?: number;
  sublabel?: string;
  color?: string;
}

export type SelectOptionInput = string | number | SelectOption;

export interface SelectSearchCreateProps {
  value?: string | number | (string | number)[];
  onChange: (value: any) => void;
  options?: SelectOptionInput[];
  placeholder?: string;
  label?: string;
  icon?: string;
  themeColor?: 'emerald' | 'amber' | 'cyan' | 'purple' | 'slate' | 'sky' | 'rose';
  helperText?: string;
  allowCreate?: boolean;
  onCreate?: (newItem: string) => Promise<string | number | void> | string | number | void;
  createLabelPrefix?: string;
  allowDuplicates?: boolean;
  maxItems?: number;
  multiple?: boolean;
  className?: string;
  disabled?: boolean;
  size?: 'xs' | 'sm' | 'md';
  allowClear?: boolean;
  showSuggestionsRow?: boolean;
}

const THEME_CONFIGS = {
  emerald: {
    border: 'border-emerald-500/40 focus-within:border-emerald-400 focus-within:ring-emerald-500/30',
    headerIconBg: 'bg-emerald-500/20 text-emerald-400',
    tagBg: 'bg-emerald-950/80 border-emerald-600/60 text-emerald-200',
    tagIcon: 'text-emerald-400',
    highlightItem: 'bg-emerald-900/60 text-emerald-200 border-emerald-500/40',
    createItem: 'bg-emerald-950/90 text-emerald-300 hover:bg-emerald-900/90 border-emerald-500/50',
    pillActive: 'bg-emerald-900/80 border-emerald-500 text-emerald-200',
    pillInactive: 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300',
    accentText: 'text-emerald-400',
    checkText: 'text-emerald-400',
  },
  amber: {
    border: 'border-amber-500/40 focus-within:border-amber-400 focus-within:ring-amber-500/30',
    headerIconBg: 'bg-amber-500/20 text-amber-400',
    tagBg: 'bg-amber-950/80 border-amber-600/60 text-amber-200',
    tagIcon: 'text-amber-400',
    highlightItem: 'bg-amber-900/60 text-amber-200 border-amber-500/40',
    createItem: 'bg-amber-950/90 text-amber-300 hover:bg-amber-900/90 border-amber-500/50',
    pillActive: 'bg-amber-900/80 border-amber-500 text-amber-200',
    pillInactive: 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-amber-500/50 hover:text-amber-300',
    accentText: 'text-amber-400',
    checkText: 'text-amber-400',
  },
  cyan: {
    border: 'border-cyan-500/40 focus-within:border-cyan-400 focus-within:ring-cyan-500/30',
    headerIconBg: 'bg-cyan-500/20 text-cyan-400',
    tagBg: 'bg-cyan-950/80 border-cyan-600/60 text-cyan-200',
    tagIcon: 'text-cyan-400',
    highlightItem: 'bg-cyan-900/60 text-cyan-200 border-cyan-500/40',
    createItem: 'bg-cyan-950/90 text-cyan-300 hover:bg-cyan-900/90 border-cyan-500/50',
    pillActive: 'bg-cyan-900/80 border-cyan-500 text-cyan-200',
    pillInactive: 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300',
    accentText: 'text-cyan-400',
    checkText: 'text-cyan-400',
  },
  purple: {
    border: 'border-purple-500/40 focus-within:border-purple-400 focus-within:ring-purple-500/30',
    headerIconBg: 'bg-purple-500/20 text-purple-400',
    tagBg: 'bg-purple-950/80 border-purple-600/60 text-purple-200',
    tagIcon: 'text-purple-400',
    highlightItem: 'bg-purple-900/60 text-purple-200 border-purple-500/40',
    createItem: 'bg-purple-950/90 text-purple-300 hover:bg-purple-900/90 border-purple-500/50',
    pillActive: 'bg-purple-900/80 border-purple-500 text-purple-200',
    pillInactive: 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-purple-500/50 hover:text-purple-300',
    accentText: 'text-purple-400',
    checkText: 'text-purple-400',
  },
  slate: {
    border: 'border-slate-700 focus-within:border-slate-500 focus-within:ring-slate-500/30',
    headerIconBg: 'bg-slate-800 text-slate-300',
    tagBg: 'bg-slate-900 border-slate-700 text-slate-200',
    tagIcon: 'text-slate-400',
    highlightItem: 'bg-slate-800 text-slate-100 border-slate-600',
    createItem: 'bg-slate-900 text-emerald-300 hover:bg-slate-800 border-emerald-500/40',
    pillActive: 'bg-slate-800 border-slate-500 text-slate-200',
    pillInactive: 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600 hover:text-slate-200',
    accentText: 'text-emerald-400',
    checkText: 'text-emerald-400',
  },
  sky: {
    border: 'border-sky-500/40 focus-within:border-sky-400 focus-within:ring-sky-500/30',
    headerIconBg: 'bg-sky-500/20 text-sky-400',
    tagBg: 'bg-sky-950/80 border-sky-600/60 text-sky-200',
    tagIcon: 'text-sky-400',
    highlightItem: 'bg-sky-900/60 text-sky-200 border-sky-500/40',
    createItem: 'bg-sky-950/90 text-sky-300 hover:bg-sky-900/90 border-sky-500/50',
    pillActive: 'bg-sky-900/80 border-sky-500 text-sky-200',
    pillInactive: 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-sky-500/50 hover:text-sky-300',
    accentText: 'text-sky-400',
    checkText: 'text-sky-400',
  },
  rose: {
    border: 'border-rose-500/40 focus-within:border-rose-400 focus-within:ring-rose-500/30',
    headerIconBg: 'bg-rose-500/20 text-rose-400',
    tagBg: 'bg-rose-950/80 border-rose-600/60 text-rose-200',
    tagIcon: 'text-rose-400',
    highlightItem: 'bg-rose-900/60 text-rose-200 border-rose-500/40',
    createItem: 'bg-rose-950/90 text-rose-300 hover:bg-rose-900/90 border-rose-500/50',
    pillActive: 'bg-rose-900/80 border-rose-500 text-rose-200',
    pillInactive: 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-rose-500/50 hover:text-rose-300',
    accentText: 'text-rose-400',
    checkText: 'text-rose-400',
  },
};

export default function SelectSearchCreate({
  value,
  onChange,
  options = [],
  placeholder = 'Buscar o seleccionar...',
  label,
  icon,
  themeColor = 'emerald',
  helperText,
  allowCreate = true,
  onCreate,
  createLabelPrefix = 'Crear',
  allowDuplicates = false,
  maxItems,
  multiple,
  className = '',
  disabled = false,
  size = 'sm',
  allowClear = false,
  showSuggestionsRow,
}: SelectSearchCreateProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // Determine if single or multiple mode
  const isMultiple = multiple !== undefined ? multiple : Array.isArray(value);

  // Normalize selected value
  const multiValues: (string | number)[] = useMemo(() => {
    if (!isMultiple) return [];
    if (Array.isArray(value)) return value;
    if (value !== undefined && value !== null && value !== '') return [value];
    return [];
  }, [isMultiple, value]);

  const singleValue = isMultiple ? undefined : value;

  // Normalize options into SelectOption[]
  const normalizedOptions: SelectOption[] = useMemo(() => {
    return options.map((opt) => {
      if (typeof opt === 'object' && opt !== null) {
        return opt as SelectOption;
      }
      return {
        value: opt,
        label: String(opt),
      };
    });
  }, [options]);

  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isCreating, setIsCreating] = useState(false);

  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const dropdownPortalRef = useRef<HTMLDivElement>(null);

  const theme = THEME_CONFIGS[themeColor] || THEME_CONFIGS.emerald;

  // Selected option object for single select
  const currentSelectedOption = useMemo(() => {
    if (isMultiple) return null;
    return normalizedOptions.find((opt) => String(opt.value) === String(singleValue)) || null;
  }, [isMultiple, normalizedOptions, singleValue]);

  // Recalculate fixed floating position for Portal rendering above all modales and z-indices
  const updatePosition = useCallback(() => {
    if (!inputContainerRef.current) return;
    const rect = inputContainerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const dropUp = spaceBelow < 220 && spaceAbove > spaceBelow;

    const width = Math.max(rect.width, 220);
    let left = rect.left;
    if (left + width > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - width - 12);
    }

    if (dropUp) {
      setCoords({
        bottom: window.innerHeight - rect.top + 6,
        left,
        width,
        maxHeight: Math.min(260, Math.max(160, spaceAbove - 24)),
      });
    } else {
      setCoords({
        top: rect.bottom + 6,
        left,
        width,
        maxHeight: Math.min(260, Math.max(160, spaceBelow - 24)),
      });
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      updatePosition();
      const handleScrollOrResize = () => updatePosition();
      window.addEventListener('resize', handleScrollOrResize);
      window.addEventListener('scroll', handleScrollOrResize, true);
      return () => {
        window.removeEventListener('resize', handleScrollOrResize);
        window.removeEventListener('scroll', handleScrollOrResize, true);
      };
    }
  }, [isOpen, updatePosition]);

  // Focus search input when single-select opens
  useEffect(() => {
    if (isOpen && !isMultiple) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [isOpen, isMultiple]);

  // Filtered options based on search term
  const filteredOptions = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return normalizedOptions;
    return normalizedOptions.filter((opt) => {
      const labelMatch = opt.label.toLowerCase().includes(term);
      const valueMatch = String(opt.value).toLowerCase().includes(term);
      const sublabelMatch = opt.sublabel?.toLowerCase().includes(term);
      return labelMatch || valueMatch || sublabelMatch;
    });
  }, [normalizedOptions, searchTerm]);

  // Check exact match to decide if create is allowed
  const isExactMatch = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return true;
    return normalizedOptions.some(
      (opt) =>
        opt.label.trim().toLowerCase() === term || String(opt.value).trim().toLowerCase() === term
    );
  }, [normalizedOptions, searchTerm]);

  const canCreateNew = allowCreate && searchTerm.trim().length > 0 && !isExactMatch;

  // Dropdown items list for keyboard navigation
  const dropdownItems = useMemo(() => {
    const items: Array<{ type: 'create' | 'option'; item?: SelectOption; label: string }> = [];
    if (canCreateNew) {
      items.push({ type: 'create', label: searchTerm.trim() });
    }
    filteredOptions.forEach((opt) => {
      items.push({ type: 'option', item: opt, label: opt.label });
    });
    return items;
  }, [canCreateNew, filteredOptions, searchTerm]);

  // Click outside listener (verifies both containerRef and dropdownPortalRef)
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inContainer = containerRef.current && containerRef.current.contains(target);
      const inDropdown = dropdownPortalRef.current && dropdownPortalRef.current.contains(target);
      if (!inContainer && !inDropdown) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset activeIndex when items change
  useEffect(() => {
    setActiveIndex(0);
  }, [searchTerm, isOpen]);

  // Handle item selection
  const handleSelectOption = (opt: SelectOption) => {
    if (isMultiple) {
      const optVal = opt.value;
      if (multiValues.some((v) => String(v) === String(optVal))) {
        onChange(multiValues.filter((v) => String(v) !== String(optVal)));
      } else {
        if (maxItems && multiValues.length >= maxItems) return;
        onChange([...multiValues, optVal]);
      }
      setSearchTerm('');
      inputRef.current?.focus();
    } else {
      onChange(opt.value);
      setIsOpen(false);
      setSearchTerm('');
    }
  };

  // Handle remove for multi-select
  const handleRemoveMulti = (itemToRemove: string | number) => {
    if (!isMultiple) return;
    onChange(multiValues.filter((v) => String(v) !== String(itemToRemove)));
    inputRef.current?.focus();
  };

  // Handle create new item
  const handleCreateNew = async (termToCreate: string) => {
    const trimmed = termToCreate.trim();
    if (!trimmed || isCreating) return;

    try {
      setIsCreating(true);
      if (onCreate) {
        const result = await onCreate(trimmed);
        if (result !== undefined && result !== null) {
          if (isMultiple) {
            onChange([...multiValues, result]);
          } else {
            onChange(result);
            setIsOpen(false);
          }
        } else {
          if (!isMultiple) {
            setIsOpen(false);
          }
        }
      } else {
        if (isMultiple) {
          if (!allowDuplicates && multiValues.some((v) => String(v).toLowerCase() === trimmed.toLowerCase())) {
            setSearchTerm('');
            return;
          }
          if (maxItems && multiValues.length >= maxItems) return;
          onChange([...multiValues, trimmed]);
        } else {
          onChange(trimmed);
          setIsOpen(false);
        }
      }
    } catch (err) {
      console.error('Error al crear nuevo elemento:', err);
    } finally {
      setIsCreating(false);
      setSearchTerm('');
    }
  };

  const handleClearAll = () => {
    if (isMultiple) {
      onChange([]);
      inputRef.current?.focus();
    } else {
      onChange('');
    }
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      setActiveIndex((prev) => (prev + 1 < dropdownItems.length ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      setActiveIndex((prev) => (prev - 1 >= 0 ? prev - 1 : dropdownItems.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (isOpen && dropdownItems.length > 0 && activeIndex < dropdownItems.length) {
        const selected = dropdownItems[activeIndex];
        if (selected.type === 'create') {
          handleCreateNew(selected.label);
        } else if (selected.item) {
          handleSelectOption(selected.item);
        }
      } else if (canCreateNew) {
        handleCreateNew(searchTerm.trim());
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setSearchTerm('');
    } else if (e.key === 'Backspace' && isMultiple && !searchTerm && multiValues.length > 0) {
      handleRemoveMulti(multiValues[multiValues.length - 1]);
    }
  };

  // Size styling classes
  const sizeClasses = {
    xs: {
      box: 'min-h-7 px-2 py-0.5 text-[10px] rounded-lg',
      chip: 'px-1.5 py-0.2 text-[9px] rounded-md',
      input: 'text-[10px]',
      dropdown: 'text-[10px]',
    },
    sm: {
      box: 'min-h-9 p-1.5 text-xs rounded-xl',
      chip: 'px-2 py-0.5 text-xs rounded-lg',
      input: 'text-xs',
      dropdown: 'text-xs',
    },
    md: {
      box: 'min-h-11 px-3 py-2 text-sm rounded-xl',
      chip: 'px-2.5 py-1 text-xs rounded-lg',
      input: 'text-sm',
      dropdown: 'text-sm',
    },
  }[size];

  const shouldShowSuggestions =
    showSuggestionsRow !== undefined ? showSuggestionsRow : isMultiple && normalizedOptions.length > 0;

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-col gap-1 transition-all ${className}`}
    >
      {/* Label and Header */}
      {label && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {icon && (
              <div
                className={`w-4 h-4 rounded-md flex items-center justify-center text-xs shrink-0 ${theme.headerIconBg}`}
              >
                <Icon icon={icon} />
              </div>
            )}
            <span className="text-xs font-black text-white">{label}</span>
            {isMultiple && multiValues.length > 0 && (
              <span className="text-[10px] font-bold text-slate-400 bg-slate-800/80 px-1.5 py-0.2 rounded-full border border-slate-700/60">
                {multiValues.length}
              </span>
            )}
          </div>

          {((isMultiple && multiValues.length > 0) || (!isMultiple && allowClear && singleValue)) && (
            <button
              type="button"
              onClick={handleClearAll}
              className="text-[10px] font-bold text-slate-500 hover:text-rose-400 transition cursor-pointer flex items-center gap-0.5"
            >
              <Icon icon="solar:trash-bin-trash-bold" className="text-[10px]" />
              <span>Limpiar</span>
            </button>
          )}
        </div>
      )}

      {/* Input / Trigger Container */}
      <div ref={inputContainerRef} className="relative">
        {isMultiple ? (
          /* MULTIPLE SELECT MODE */
          <div
            onClick={() => {
              inputRef.current?.focus();
              if (!isOpen) {
                setIsOpen(true);
                updatePosition();
              }
            }}
            className={`${sizeClasses.box} bg-slate-950/95 border transition-all duration-150 flex flex-wrap items-center gap-1.5 cursor-text ${
              disabled ? 'opacity-50 cursor-not-allowed' : theme.border
            }`}
          >
            {multiValues.map((item) => {
              const matchedOpt = normalizedOptions.find((o) => String(o.value) === String(item));
              const displayLabel = matchedOpt ? matchedOpt.label : String(item);
              return (
                <span
                  key={String(item)}
                  className={`inline-flex items-center gap-1.5 font-black shadow-xs transition-all animate-bump shrink-0 border ${sizeClasses.chip} ${theme.tagBg}`}
                >
                  {matchedOpt?.icon && <Icon icon={matchedOpt.icon} className="shrink-0 text-xs" />}
                  <span className="truncate max-w-[160px]">{displayLabel}</span>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveMulti(item);
                    }}
                    className="text-slate-400 hover:text-rose-300 p-0.5 rounded-full hover:bg-slate-800/60 transition cursor-pointer shrink-0"
                    title={`Eliminar ${displayLabel}`}
                  >
                    <Icon icon="solar:close-circle-bold" className="text-xs" />
                  </button>
                </span>
              );
            })}

            <div className="flex-1 min-w-[110px] flex items-center gap-1 px-1">
              <Icon icon="solar:magnifer-bold" className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                disabled={disabled}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  if (!isOpen) {
                    setIsOpen(true);
                    updatePosition();
                  }
                }}
                onFocus={() => {
                  setIsOpen(true);
                  updatePosition();
                }}
                onKeyDown={handleKeyDown}
                placeholder={multiValues.length === 0 ? placeholder : 'Buscar o añadir...'}
                className={`w-full bg-transparent text-white placeholder-slate-500 outline-none font-medium ${sizeClasses.input}`}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSearchTerm('');
                  }}
                  className="text-slate-500 hover:text-slate-300 p-0.5"
                >
                  <Icon icon="solar:close-circle-bold" className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ) : (
          /* SINGLE SELECT MODE TRIGGER */
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              if (!disabled) {
                setIsOpen(!isOpen);
                if (!isOpen) updatePosition();
              }
            }}
            className={`w-full ${sizeClasses.box} bg-slate-950/95 border transition-all duration-150 flex items-center justify-between gap-2 text-left cursor-pointer ${
              disabled ? 'opacity-50 cursor-not-allowed' : theme.border
            } ${isOpen ? 'ring-2 ring-emerald-500/30' : ''}`}
          >
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              {currentSelectedOption?.icon ? (
                <Icon icon={currentSelectedOption.icon} className={`shrink-0 text-sm ${theme.accentText}`} />
              ) : icon ? (
                <Icon icon={icon} className="shrink-0 text-slate-400 text-sm" />
              ) : null}

              {currentSelectedOption ? (
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="truncate font-bold text-white">
                    {currentSelectedOption.label}
                  </span>
                  {currentSelectedOption.count !== undefined && (
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                      {currentSelectedOption.count}
                    </span>
                  )}
                  {currentSelectedOption.sublabel && (
                    <span className="text-[10px] text-slate-400 truncate">
                      ({currentSelectedOption.sublabel})
                    </span>
                  )}
                </div>
              ) : (
                <span className="truncate text-slate-400 font-medium">
                  {placeholder}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {allowClear && singleValue !== undefined && singleValue !== '' && !disabled && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleClearAll();
                  }}
                  className="text-slate-500 hover:text-rose-400 p-0.5 rounded transition"
                  title="Limpiar selección"
                >
                  <Icon icon="solar:close-circle-bold" className="text-xs" />
                </span>
              )}
              <Icon
                icon={isOpen ? 'solar:alt-arrow-up-bold' : 'solar:alt-arrow-down-bold'}
                className="w-3.5 h-3.5 text-slate-400 transition-transform duration-200"
              />
            </div>
          </button>
        )}
      </div>

      {/* POPOVER DROPDOWN RENDERED VIA PORTAL DIRECTLY ON DOCUMENT.BODY FOR ABSOLUTE TOP-LAYER Z-INDEX */}
      {isOpen && !disabled && coords && mounted && typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={dropdownPortalRef}
            className="fixed z-[99999] bg-slate-900/98 border border-slate-700 rounded-xl shadow-2xl shadow-black/95 overflow-hidden flex flex-col backdrop-blur-2xl animate-fade-in text-white"
            style={{
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              maxHeight: `${coords.maxHeight}px`,
            }}
          >
            {/* Search Box inside Single-Select Popover */}
            {!isMultiple && (
              <div className="p-1.5 border-b border-slate-800 bg-slate-950/70">
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700/80">
                  <Icon icon="solar:magnifer-bold" className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Escribe para buscar..."
                    className="w-full bg-transparent text-xs text-white placeholder-slate-500 outline-none font-medium"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="text-slate-500 hover:text-slate-300 p-0.5"
                    >
                      <Icon icon="solar:close-circle-bold" className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Create option button if allowed and typed term is new */}
            {canCreateNew && (
              <button
                type="button"
                disabled={isCreating}
                onClick={() => handleCreateNew(searchTerm.trim())}
                className={`flex items-center justify-between gap-2 px-3 py-2 text-xs font-black border-b border-slate-800 transition cursor-pointer text-left ${theme.createItem}`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {isCreating ? (
                    <Icon icon="solar:spinner-line" className="w-4 h-4 shrink-0 animate-spin text-emerald-400" />
                  ) : (
                    <Icon icon="solar:add-circle-bold" className="w-4 h-4 shrink-0 text-emerald-400" />
                  )}
                  <span className="truncate">
                    {createLabelPrefix}: <strong className="underline decoration-emerald-400">{searchTerm.trim()}</strong>
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 font-mono bg-slate-800/80 px-1.5 py-0.5 rounded border border-slate-700 shrink-0">
                  ↵ Enter
                </span>
              </button>
            )}

            {/* List of matching options */}
            <div className="overflow-y-auto p-1 space-y-0.5 flex-1">
              {filteredOptions.length === 0 && !canCreateNew ? (
                <div className="p-3 text-center text-xs text-slate-400 font-medium">
                  {allowCreate ? (
                    <span>No se encontraron opciones. Escribe para crear una.</span>
                  ) : (
                    <span>No se encontraron resultados coincidentes.</span>
                  )}
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = isMultiple
                    ? multiValues.some((v) => String(v) === String(opt.value))
                    : String(singleValue) === String(opt.value);

                  const isHighlighted = idx === (canCreateNew ? activeIndex - 1 : activeIndex);

                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      onClick={() => handleSelectOption(opt)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-bold transition text-left cursor-pointer ${
                        isSelected
                          ? `${theme.highlightItem}`
                          : isHighlighted
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {opt.icon && (
                          <Icon icon={opt.icon} className={`text-sm shrink-0 ${isSelected ? theme.accentText : 'text-slate-400'}`} />
                        )}
                        <span className="truncate">{opt.label}</span>
                        {opt.sublabel && (
                          <span className="text-[10px] font-normal text-slate-400 truncate">
                            {opt.sublabel}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {opt.count !== undefined && (
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-800/80 text-slate-400 border border-slate-700/60">
                            {opt.count}
                          </span>
                        )}
                        {opt.badge && (
                          <span className="text-[9px] uppercase font-black px-1.5 py-0.2 rounded bg-slate-800 text-amber-300 border border-amber-900/40">
                            {opt.badge}
                          </span>
                        )}
                        {isSelected ? (
                          <Icon icon="solar:check-circle-bold" className={`w-4 h-4 ${theme.checkText}`} />
                        ) : isMultiple ? (
                          <span className="text-[10px] text-slate-500 hover:text-slate-300 font-normal">
                            + Añadir
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )
      }

      {/* Suggested pills row if enabled */}
      {shouldShowSuggestions && (
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 allow-scroll-x">
          <span className="text-[9px] uppercase font-black text-slate-500 tracking-wider shrink-0 pr-1">
            Sugeridos:
          </span>
          {normalizedOptions.map((opt) => {
            const isSelected = isMultiple
              ? multiValues.some((v) => String(v) === String(opt.value))
              : String(singleValue) === String(opt.value);

            return (
              <button
                key={String(opt.value)}
                type="button"
                disabled={disabled}
                onClick={() => handleSelectOption(opt)}
                className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                  isSelected ? theme.pillActive : theme.pillInactive
                }`}
              >
                {opt.icon ? (
                  <Icon icon={opt.icon} className={`text-[11px] ${isSelected ? theme.accentText : 'text-slate-400'}`} />
                ) : (
                  <Icon
                    icon={isSelected ? 'solar:check-circle-bold' : 'solar:add-circle-bold'}
                    className={`text-[11px] ${isSelected ? theme.accentText : 'text-slate-400'}`}
                  />
                )}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {helperText && (
        <p className="text-[10px] text-slate-500 font-medium px-0.5">{helperText}</p>
      )}
    </div>
  );
}
