<template>
  <div class="section-container">
    <!-- <div class="filter-panel">
      <n-space>
        <n-input v-model:value="searchQuery" placeholder="Поиск категории..." clearable style="width: 300px" />
      </n-space>
    </div> -->

    <AdminTable
      :loading="loading"
      :columns="columns"
      :data="age"
      :bordered="false"
      :pagination="{ pageSize: 10 }"
    />

    <n-modal
      v-model:show="showModal"
      preset="card"
      style="width: 500px"
      title="Создание новой возрастной категории"
      :segmented="{ content: 'soft', footer: 'soft' }"
    >
      <n-form ref="formRef" :model="selectedItem" label-placement="top">
        <n-form-item label="Название возрастной категории" v-bind="fieldProps(selectedItem, 'age', 'age_category_name')">
          <n-input v-model:value="selectedItem.age_category_name" placeholder="Например: Для детей (0-6 лет)" />
        </n-form-item>
      </n-form>

      <template #footer>
        <div class="modal-footer">
          <n-space justify="center">
            <n-button @click="showModal = false">Отмена</n-button>
            <BaseButton
              class="small-btn"
              text="Создать категорию"
              @click="handleSave"
              :loading="loading"
            />
          </n-space>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<script setup>
import AdminTable from '../AdminTable.vue';
import { useAdminValidation } from '@/composables/useAdminValidation'
import { getApiErrorMessage } from '@/utils/apiError'
import { ref, computed, inject, watch, onMounted, h } from 'vue';
import { useDataStore } from '@/stores/counter';
import { NModal, NForm, NFormItem, NInput, NButton, NSpace, useMessage, useDialog } from 'naive-ui';
import BaseButton from '@/components/ui/button/BaseButton.vue';

const { fieldProps, submitValidation, resetValidation, applyApiErrors } = useAdminValidation();

const store = useDataStore();
const age = computed(() => store.getAge);
const message = useMessage();
const dialog = useDialog();
const loading = ref(false);

const showModal = ref(false);
const selectedItem = ref({
  age_category_name: ''
});

const columns = [
  { title: 'ID', key: 'age_category_id'},
  { title: 'Название', key: 'age_category_name' },
  {
    title: 'Действия',
    key: 'actions',
    width: 150,
    align: 'center',
    render(row) {
      return h(
        NButton,
        {
          type: 'error',
          size: 'small',
          ghost: true,
          onClick: () => confirmDelete(row)
        },
        { default: () => 'Удалить' }
      );
    }
  }
];

const addTrigger = inject('admin-add-event');
watch(addTrigger, () => {
  selectedItem.value = { age_category_name: '' };
  showModal.value = true;
});

async function handleSave() {
  if (loading.value) return;
  if (submitValidation(selectedItem.value, 'age').length) return;

  try {
    loading.value = true;
    await store.PostAdminNewAge({ name: selectedItem.value.age_category_name });
    message.success('Возрастная категория успешно создана');
    showModal.value = false;
    await store.FetchAge();
  } catch (e) {
    const { message: feedback } = applyApiErrors(e, selectedItem.value, 'Ошибка при создании', { name: 'age_category_name' });
    if (feedback) message.error(feedback);
  } finally {
    loading.value = false;
  }
}

function confirmDelete(age) {
  dialog.warning({
    title: 'Удаление категории',
    content: `Вы действительно хотите удалить категорию "${age.age_category_name}"?`,
    positiveText: 'Удалить',
    negativeText: 'Отмена',
    onPositiveClick: async () => {
      try {
        await store.deleteAge(age.age_category_id);
        message.success('Возрастная категория удалена');
        await store.FetchAge();
      } catch (e) {
        message.error(getApiErrorMessage(e, 'Не удалось удалить категорию'));
      }
    }
  });
}

onMounted(() => store.FetchAge().catch(e => message.error(getApiErrorMessage(e, 'Ошибка загрузки данных'))));

watch(showModal, resetValidation);
</script>

<style scoped>
.modal-footer {
  display: flex;
  flex-direction: column;
  gap: 15px;
  width: 100%;
}
.action-btn {
  display: flex;
  justify-content: center;
  gap: 10px;
}
.save-btn {
  display: flex;
  justify-content: center;
}
.small-btn {
  font-size: 16px;
}
</style>
