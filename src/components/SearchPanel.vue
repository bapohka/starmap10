<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useStarStore } from '../stores/starStore'
import type { SearchResult, StarData } from '../types/star'

const store = useStarStore()
const query = ref('')
const isOpen = ref(false)
const selectedIndex = ref(-1)
let blurTimerId: ReturnType<typeof setTimeout> | null = null

const emit = defineEmits<{
  search: [query: string]
  select: [star: StarData]
}>()

const suggestions = computed<SearchResult[]>(() => {
  const q = query.value.trim()
  if (q.length < 1) return []
  return store.searchStars(q).slice(0, 9)
})

watch(query, () => {
  isOpen.value = query.value.trim().length >= 1
  selectedIndex.value = -1
})

function onSubmit(): void {
  const q = query.value.trim()
  if (!q) return
  emit('search', q)
  isOpen.value = false
}

function onSelectSuggestion(result: SearchResult): void {
  query.value = result.star.name
  emit('select', result.star)
  isOpen.value = false
}

function onKeyDown(e: KeyboardEvent): void {
  if (!isOpen.value || suggestions.value.length === 0) return

  if (e.key === 'ArrowDown') {
    e.preventDefault()
    selectedIndex.value = Math.min(selectedIndex.value + 1, suggestions.value.length - 1)
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    selectedIndex.value = Math.max(selectedIndex.value - 1, 0)
  } else if (e.key === 'Enter' && selectedIndex.value >= 0) {
    e.preventDefault()
    onSelectSuggestion(suggestions.value[selectedIndex.value]!)
  } else if (e.key === 'Escape') {
    isOpen.value = false
  }
}

function onBlur(): void {
  if (blurTimerId !== null) clearTimeout(blurTimerId)
  blurTimerId = setTimeout(() => {
    isOpen.value = false
    blurTimerId = null
  }, 150)
}

onBeforeUnmount(() => {
  if (blurTimerId !== null) clearTimeout(blurTimerId)
})

const listboxId = 'star-search-listbox'
</script>

<template>
  <div class="search-panel">
    <div class="search-input-wrap">
      <input
        v-model="query"
        type="text"
        placeholder="Search star or alias…"
        autocomplete="off"
        role="combobox"
        :aria-expanded="isOpen && suggestions.length > 0"
        :aria-controls="listboxId"
        aria-autocomplete="list"
        aria-label="Search stars by name or catalog alias"
        :aria-activedescendant="selectedIndex >= 0 ? `star-option-${selectedIndex}` : undefined"
        @keyup.enter="onSubmit"
        @keydown="onKeyDown"
        @focus="isOpen = query.trim().length >= 1"
        @blur="onBlur"
      />
      <ul
        v-if="isOpen && suggestions.length > 0"
        :id="listboxId"
        role="listbox"
        class="suggestions"
        aria-label="Star suggestions"
      >
        <li
          v-for="(item, i) in suggestions"
          :id="`star-option-${i}`"
          :key="item.star.id"
          role="option"
          :aria-selected="i === selectedIndex"
          :class="['suggestion', { active: i === selectedIndex }]"
          @mousedown.prevent="onSelectSuggestion(item)"
        >
          <span class="sug-left">
            <span class="sug-name">{{ item.star.name }}</span>
            <span v-if="item.matchedAlias" class="sug-alias">aka {{ item.matchedAlias }}</span>
          </span>
          <span class="sug-meta">
            {{ item.star.distance.toFixed(2) }} pc &middot; {{ item.star.spectralType }}
          </span>
        </li>
      </ul>
    </div>
    <button aria-label="Find star" @click="onSubmit">Find</button>
  </div>
</template>

<style scoped>
.search-panel {
  position: absolute;
  top: 1rem;
  left: 1rem;
  display: flex;
  gap: 0.45rem;
  pointer-events: auto;
  z-index: 12;
}

.search-input-wrap {
  position: relative;
}

.search-input-wrap input {
  padding: 0.45rem 0.72rem;
  border: 1px solid rgba(150, 180, 255, 0.2);
  border-radius: 8px;
  background: rgba(6, 10, 22, 0.86);
  backdrop-filter: blur(10px);
  color: #eef3ff;
  font-family: var(--font-sans);
  font-size: 0.84rem;
  width: 235px;
  outline: none;
}

.search-input-wrap input:focus {
  border-color: rgba(110, 210, 255, 0.65);
}

.search-input-wrap input::placeholder {
  color: #6d7894;
}

.suggestions {
  position: absolute;
  top: 100%;
  left: 0;
  width: max(100%, 290px);
  margin: 5px 0 0;
  padding: 0;
  list-style: none;
  background: rgba(8, 12, 26, 0.96);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(150, 180, 255, 0.16);
  border-radius: 8px;
  overflow-y: auto;
  max-height: 310px;
}

.suggestion {
  padding: 0.48rem 0.72rem;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.6rem;
}

.suggestion:hover,
.suggestion.active {
  background: rgba(70, 125, 210, 0.22);
}

.sug-left {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.sug-name {
  color: #edf2ff;
  font-size: 0.82rem;
}

.sug-alias {
  color: #7c96c2;
  font-size: 0.67rem;
  font-family: var(--font-mono);
}

.sug-meta {
  color: #7f8ca8;
  font-size: 0.7rem;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.search-panel button {
  padding: 0.45rem 0.85rem;
  border-radius: 8px;
  border: 1px solid rgba(150, 180, 255, 0.2);
  background: rgba(32, 54, 96, 0.78);
  color: #e6eeff;
  cursor: pointer;
  font-size: 0.82rem;
}

.search-panel button:hover {
  background: rgba(50, 82, 140, 0.92);
}

@media (max-width: 768px) {
  .search-panel {
    top: 0.5rem;
    left: 0.5rem;
  }

  .search-panel button {
    display: none;
  }

  .search-input-wrap input {
    width: calc(100vw - 1rem);
    max-width: none;
  }

  .suggestions {
    width: calc(100vw - 1rem);
  }
}
</style>
