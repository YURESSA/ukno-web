<script setup>
import { computed, h, inject } from 'vue'
import { NDataTable } from 'naive-ui'

const props = defineProps({ columns: Array, pagination: Object, scrollX: [Number, String] })
const compact = inject('admin-compact')
const scrollToTop = inject('admin-scroll-top')
const fields = computed(() => compact.value ? props.columns.map(column => ({
  ...column,
  width: undefined,
  ellipsis: false,
  className: column.sorter ? 'sortable' : '',
  cellProps: () => ({ 'data-label': column.title }),
  render: column.key === 'email'
    ? row => h('span', { class: 'admin-email', title: row.email }, row.email || '—')
    : column.render,
})) : props.columns)
</script>

<template>
  <NDataTable
    :class="{ 'admin-cards': compact }"
    :columns="fields"
    @update:page="compact && scrollToTop()"
    :scroll-x="compact ? undefined : scrollX"
    :pagination="compact && pagination ? { ...pagination, simple: true } : pagination"
  />
</template>
