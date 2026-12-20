"use client";

import { useEffect, useId, useState, type KeyboardEvent } from "react";

type TopicFilterProps = {
  topics: string[];
  value: string | null;
  onChange: (topic: string | null) => void;
};

export function TopicFilter({ topics, value, onChange }: TopicFilterProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState(-1);
  const search = query.trim().toLowerCase();
  const choices = search
    ? topics.filter((topic) => topic.toLowerCase().includes(search))
    : [null, ...topics];
  const activeIndex = open && highlighted < choices.length ? highlighted : -1;
  const optionId = activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined;

  useEffect(() => {
    if (optionId) document.getElementById(optionId)?.scrollIntoView({ block: "nearest" });
  }, [optionId]);

  function close() {
    setOpen(false);
    setQuery("");
    setHighlighted(-1);
  }

  function select(topic: string | null) {
    onChange(topic);
    close();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      if (!choices.length) return;
      if (event.key === "ArrowDown") {
        setHighlighted(Math.min(activeIndex + 1, choices.length - 1));
      } else {
        setHighlighted(activeIndex < 0 ? choices.length - 1 : Math.max(activeIndex - 1, 0));
      }
    } else if (open && event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      select(choices[activeIndex]);
    } else if (open && event.key === "Escape") {
      event.preventDefault();
      close();
    }
  }

  return (
    <div className="topic-filter">
      <input
        role="combobox"
        aria-label="Filter by topic"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={optionId}
        autoComplete="off"
        placeholder={open ? "Search topics…" : "All topics"}
        value={open ? query : value ?? ""}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={close}
        onChange={(event) => {
          setOpen(true);
          setQuery(event.target.value);
          setHighlighted(0);
        }}
        onKeyDown={handleKeyDown}
      />
      <span className="topic-filter-chevron" aria-hidden="true">▾</span>
      {open && (
        <div className="topic-filter-popup">
          <ul id={listId} role="listbox" aria-label="Available topics">
            {choices.map((topic, index) => (
              <li
                id={`${listId}-${index}`}
                key={topic ?? ""}
                role="option"
                aria-selected={topic === value}
                data-highlighted={index === activeIndex}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => select(topic)}
              >
                <span>{topic ?? "All topics"}</span>
                {topic === value && <span aria-hidden="true">✓</span>}
              </li>
            ))}
          </ul>
          {!choices.length && <p role="status">No matching topics.</p>}
        </div>
      )}
    </div>
  );
}
