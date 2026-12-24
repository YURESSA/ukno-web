<template>
  <div class="section-container">
    <div class="filter-panel" style="margin-bottom: 20px;">
      <n-space>
        <n-input
          v-model:value="searchQuery"
          placeholder="Поиск по заголовку, тексту или автору..."
          clearable
          style="width: 400px"
        />
        <n-select
          v-model:value="publicationFilter"
          :options="publicationOptions"
          aria-label="Статус публикации"
          style="width: 180px"
        />
      </n-space>
    </div>

    <AdminTable
      :loading="loading"
      :columns="columns"
      :data="filteredNews"
      :row-props="rowProps"
      :pagination="{ pageSize: 10 }"
    />

    <n-modal
      v-model:show="showModal"
      preset="card"
      style="width: 900px"
      :title="isEdit ? 'Редактирование новости' : 'Создать новую новость'"
    >
      <n-form ref="formRef" :model="selectedItem" label-placement="top">
        <n-grid :cols="2" :x-gap="20">
          <n-form-item-gi span="2" label="Заголовок" v-bind="fieldProps(selectedItem, 'news', 'title', isEdit)">
            <n-input v-model:value="selectedItem.title" placeholder="Введите заголовок" />
          </n-form-item-gi>

          <n-form-item-gi span="2" label="Краткое описание" v-bind="fieldProps(selectedItem, 'news', 'short_description', isEdit)">
            <n-input
              v-model:value="selectedItem.short_description"
              type="textarea"
              :autosize="{ minRows: 2 }"
              placeholder="Короткое превью..."
            />
          </n-form-item-gi>

          <n-form-item-gi span="2" label="Содержимое" v-bind="fieldProps(selectedItem, 'news', 'content', isEdit)">
            <Editor v-model="selectedItem.content" />
          </n-form-item-gi>
          <n-form-item-gi span="2" label="Изображения новости">
            <n-upload
              :default-upload="false"
              multiple
              directory-dnd
              :default-file-list="fileList"
              :max="1"
              list-type="image-card"
              @change="handleUploadChange"
              @remove="handleRemove"
            >
              <n-upload-dragger>
                <div>
                  <n-icon size="32">
                    +
                  </n-icon>
                </div>
              </n-upload-dragger>
            </n-upload>
          </n-form-item-gi>

          <n-form-item-gi label="Автор фото" v-bind="fieldProps(selectedItem, 'news', 'photo_author', isEdit)">
            <n-input v-model:value="selectedItem.photo_author" placeholder="Кто сделал фото?" />
          </n-form-item-gi>

          <n-form-item-gi label="Дата публикации" v-bind="fieldProps(selectedItem, 'news', 'created_at', isEdit)">
            <input v-if="compact" type="datetime-local"
              :value="selectedItem.created_at?.replace(' ', 'T').slice(0, 16)"
              @input="selectedItem.created_at = $event.target.value ? $event.target.value.replace('T', ' ') + ':00' : null" />
            <n-date-picker v-else
              v-model:formatted-value="selectedItem.created_at"
              format="yyyy-MM-dd HH:mm"
              value-format="yyyy-MM-dd HH:mm:00"
              :time-picker-props="{ format: 'HH:mm' }"
              type="datetime"
              style="width: 100%"
              clearable
            />
          </n-form-item-gi>
        </n-grid>
      </n-form>

      <template #footer>
        <n-space justify="end">
          <n-button v-if="isEdit" type="error" ghost @click="confirmDelete">Удалить</n-button>
          <n-button @click="showModal = false">Отмена</n-button>
          <BaseButton
            :text="isEdit ? 'Сохранить изменения' : 'Опубликовать'"
            @click="handleSave"
            :loading="loading"
          />
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<script setup>
import AdminTable from '../AdminTable.vue';
import { useAdminValidation } from '@/composables/useAdminValidation'
import { getApiErrorMessage } from '@/utils/apiError'
import { ref, computed, inject, watch, onMounted, h } from 'vue';
import { useDataStore, baseUrl } from '@/stores/counter';
import {
  NModal, NForm, NFormItemGi, NGrid, NInput,
  NDatePicker, NButton, NSpace, NAvatar, NUpload, NUploadDragger,
  NIcon, NSelect, NTag, useMessage, useDialog
} from 'naive-ui';
import BaseButton from '@/components/ui/button/BaseButton.vue';
import Editor from '@/components/ui/Editor.vue';

const { fieldProps, submitValidation, resetValidation, applyApiErrors } = useAdminValidation();

const store = useDataStore();
const message = useMessage();
const dialog = useDialog();
const loading = ref(false);

const showModal = ref(false);
const isEdit = ref(false);
const searchQuery = ref('');
const publicationFilter = ref('all');
const publicationLabels = {
  published: 'Опубликовано',
  scheduled: 'Ждёт публикации'
};
const publicationOptions = [
  { label: 'Все статусы', value: 'all' },
  { label: publicationLabels.published, value: 'published' },
  { label: publicationLabels.scheduled, value: 'scheduled' }
];

const selectedItem = ref({
  news_id: null,
  title: '',
  short_description: '',
  content: '',
  photo_author: '',
  created_at: null
});

const columns = [
  { title: 'ID', key: 'news_id', width: 60 },
  {
    title: 'Превью',
    key: 'images',
    width: 150,
    render: (row) => {
      if (row.images?.length) {
        return h(NAvatar, {
          size: 96,
          src: `${baseUrl}${row.images[0]}`,
          objectFit: 'cover'
        });
      }
      return '—';
    }
  },
  { title: 'Заголовок', key: 'title', sorter: 'default', ellipsis: { tooltip: true }, width: 450  },
  { title: 'Краткое описание', key: 'short_description', render: (row) => row.short_description || 'Отсутствует' },
  {
    title: 'Автор',
    key: 'author',
    render: (row) => row.author?.full_name || 'Не указан',
    width: 150
  },
  {
    title: 'Дата',
    key: 'created_at',
    width: 150,
    render: (row) => row.created_at?.split('T')[0]
  },
  {
    title: 'Статус',
    key: 'is_published',
    width: 170,
    render: (row) => h(NTag, { type: row.is_published ? 'success' : 'warning' }, {
      default: () => row.is_published ? publicationLabels.published : publicationLabels.scheduled
    })
  }
];

const filteredNews = computed(() => {
  const data = store.getNews?.news || [];
  const query = searchQuery.value.trim().toLowerCase();
  return data.filter((news) => {
    const status = news.is_published ? 'published' : 'scheduled';
    const matchesStatus = publicationFilter.value === 'all' || publicationFilter.value === status;
    const matchesSearch = !query || [news.title, news.author?.full_name, news.content]
      .some(value => value?.toLowerCase().includes(query));
    return matchesStatus && matchesSearch;
  });
});

const fileList = ref([]);
const newFiles = ref([]);

const handleUploadChange = (data) => {
  fileList.value = data.fileList;
  newFiles.value = data.fileList
    .filter(item => item.file)
    .map(item => item.file);
};

const handleRemove = (data) => {
  const { file } = data;

  if (!file.id.startsWith('old-')) {
    newFiles.value = newFiles.value.filter(f => f.name !== file.name);
    message.info('Файл удален из очереди на загрузку');
    return true;
  }

  return new Promise((resolve) => {
    dialog.warning({
      title: 'Удаление фото',
      content: 'Вы уверены, что хотите удалить это фото с сервера?',
      positiveText: 'Удалить',
      negativeText: 'Отмена',
      onPositiveClick: async () => {
        try {
          const photoIndex = parseInt(file.id.replace('old-', '')) + 1;

          loading.value = true;
          await store.DeleteAdminNewsPhoto(selectedItem.value.news_id, photoIndex);

          selectedItem.value.images.splice(photoIndex, 1);

          message.success('Фото успешно удалено');
          await store.FetchAdminNews();

          resolve(true);
        } catch (e) {
          console.error(e);
          message.error(getApiErrorMessage(e, 'Ошибка сервера при удалении фото'));
          resolve(false);
        } finally {
          loading.value = false;
        }
      },
      onNegativeClick: () => resolve(false)
    });
  });
};

const rowProps = (row) => ({
  style: 'cursor: pointer',
  onClick: () => {
    isEdit.value = true;
    const item = { ...row };

    if (item.images && item.images.length > 0) {
      fileList.value = item.images.map((img, index) => ({
        id: `old-${index}`,
        name: `Снимок ${index + 1}`,
        status: 'finished',
        url: `${baseUrl}${img.photo_url || img}`,
        fullData: img
      }));
    }

    newFiles.value = [];
    if (item.created_at) {
      item.created_at = item.created_at.replace('T', ' ').slice(0, 16) + ':00';
    }
    selectedItem.value = item;
    showModal.value = true;
  }
});

const compact = inject('admin-compact');
const addTrigger = inject('admin-add-event');
watch(addTrigger, () => {
  isEdit.value = false;
  fileList.value = [];
  newFiles.value = [];
  selectedItem.value = {
    news_id: null,
    title: '',
    short_description: '',
    content: '',
    photo_author: '',
    created_at: null
  };

  showModal.value = true;
});

async function handleSave() {
  if (loading.value) return;
  if (submitValidation(selectedItem.value, 'news', isEdit.value).length) return;

  try {
    loading.value = true;

    const dataToSerialize = {
      title: selectedItem.value.title,
      content: selectedItem.value.content,
      photo_author: selectedItem.value.photo_author,
      short_description: selectedItem.value.short_description || "",
      created_at: selectedItem.value.created_at
    };

    const formData = new FormData();
    formData.append('data', JSON.stringify(dataToSerialize));

    let newsId = selectedItem.value.news_id;

    if (isEdit.value) {
      await store.PutAdminNews(newsId, formData);
    } else {
      const res = await store.PostAdminNews(formData);
      newsId = res.data.news_id || res.data.id;
    }

    if (newFiles.value && newFiles.value.length > 0) {
      console.log('Файлы к отправке:', newFiles.value);

      const uploadPromises = newFiles.value.map(file => {
        const rawFile = file.file || file;
        return store.PostAdminNewsPhoto(newsId, rawFile);
      });

      console.log('Массив промисов:', uploadPromises);
      await Promise.all(uploadPromises);
      console.log('Все фото загружены');
    }

    message.success(isEdit.value ? 'Новость обновлена' : 'Новость создана');
    showModal.value = false;
    await store.FetchAdminNews();

  } catch (e) {
    console.error(e);
    const { message: feedback } = applyApiErrors(e, selectedItem.value, 'Ошибка при сохранении');
    if (feedback) message.error(feedback);
  } finally {
    loading.value = false;
  }
}

function confirmDelete() {
  dialog.warning({
    title: 'Удаление новости',
    content: `Вы уверены, что хотите полностью удалить новость "${selectedItem.value.title}"? Это действие необратимо.`,
    positiveText: 'Удалить',
    negativeText: 'Отмена',
    onPositiveClick: async () => {
      try {
        loading.value = true;
        await store.DeleteAdminNews(selectedItem.value.news_id);
        message.success('Новость успешно удалена');
        showModal.value = false;
        await store.FetchAdminNews();
      } catch (e) {
        message.error(getApiErrorMessage(e, 'Не удалось удалить новость'));
      } finally {
        loading.value = false;
      }
    }
  });
}

onMounted(() => store.FetchAdminNews().catch(e => message.error(getApiErrorMessage(e, 'Ошибка загрузки данных'))));

watch(showModal, resetValidation);
</script>
