<template>
  <div class="team-section">
    <n-space vertical size="large">
      <n-h2 style="margin: 0">Команда</n-h2>

      <AdminTable
        :columns="columns"
        :data="team"
        :loading="loading"
        :row-props="rowProps"
      />
    </n-space>

    <n-modal
      v-model:show="showModal"
      preset="card"
      style="width: 500px"
      :title="isEditMode ? 'Редактировать сотрудника' : 'Новый сотрудник'"
    >
      <n-form>
        <n-form-item label="ФИО" v-bind="fieldProps(memberModel, 'team', 'full_name')">
          <n-input v-model:value="memberModel.full_name" placeholder="Константин Константинопольский" />
        </n-form-item>

        <n-form-item label="Описание" v-bind="fieldProps(memberModel, 'team', 'description')">
          <Editor v-model="memberModel.description" />
        </n-form-item>

        <n-form-item label="Фото сотрудника">
          <n-upload
            :default-upload="false"
            v-model:file-list="fileList"
            @change="handleUploadChange"
            @remove="handleRemove"
            :max="1"
            list-type="image-card"
            accept="image/*"
          >
            Нажмите, чтобы <br> загрузить новое
          </n-upload>
        </n-form-item>
      </n-form>

      <template #footer>
        <n-space justify="space-between">
          <n-button v-if="isEditMode" type="error" ghost @click="handleDelete">Удалить</n-button>
          <div v-else></div> <n-space>
            <n-button @click="showModal = false">Отмена</n-button>
            <n-button type="primary" :loading="submitLoading" @click="handleSave">Сохранить</n-button>
          </n-space>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<script setup>
import AdminTable from '../AdminTable.vue';
import DOMPurify from 'dompurify'
import { useAdminValidation } from '@/composables/useAdminValidation'
import { getApiErrorMessage } from '@/utils/apiError'
import { ref, onMounted, h, inject, watch, computed } from 'vue'
import { baseUrl, useDataStore } from '@/stores/counter'
import {
  NButton, useMessage, NSpace, NH2,
  NModal, NForm, NFormItem, NInput, NUpload, NImage, useDialog
} from 'naive-ui'
import Editor from '@/components/ui/Editor.vue'

const { fieldProps, submitValidation, resetValidation, applyApiErrors } = useAdminValidation();

const store = useDataStore()
const message = useMessage()
const dialog = useDialog();
const team = computed(() => store.getTeamData)
const fileList = ref([])

const addEvent = inject('admin-add-event')

const showModal = ref(false)
const isEditMode = ref(false)
const loading = ref(false)
const submitLoading = ref(false)

const memberModel = ref({
  id: null,
  full_name: '',
  description: '',
  photo: null,
  photo_url: ''
})

watch(addEvent, () => {
  openCreateModal()
})

const columns = [
  {
    title: 'Фото',
    key: 'photo',
    width: 350,
    render(row) {
      return h(NImage, {
        width: 90,
        height: 90,
        src: baseUrl + row.photo,
        style: 'border-radius: 4px; object-fit: cover;',
        onClick: (e) => e.stopPropagation()
      })
    }
  },
  { title: 'ФИО', key: 'full_name', width: 550 },
  {
    title: 'Описание',
    key: 'description',
    render: ({ description }) => h('div', {
      innerHTML: DOMPurify.sanitize(description || '', {
        ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 's', 'ul', 'ol', 'li', 'blockquote', 'h4', 'h5'],
        ALLOWED_ATTR: [],
        ALLOW_DATA_ATTR: false,
        ALLOW_ARIA_ATTR: false
      })
    })
  }
]

const rowProps = (row) => {
  return {
    style: 'cursor: pointer',
    onClick: () => {
      openEditModal(row)
    }
  }
}

const openEditModal = (row) => {
  isEditMode.value = true
  memberModel.value = {
    id: row.id,
    full_name: row.full_name,
    description: row.description,
    photo: null,
    photo_url: row.photo
  }

  if (row.photo) {
    fileList.value = [
      {
        id: 'existing-photo',
        name: 'current_photo.png',
        status: 'finished',
        url: baseUrl + row.photo
      }
    ]
  } else {
    fileList.value = []
  }

  showModal.value = true
}

const openCreateModal = () => {
  isEditMode.value = false
  memberModel.value = { id: null, full_name: '', description: '', photo: null, photo_url: '' }
  fileList.value = []
  showModal.value = true
}

const handleUploadChange = (data) => {
  memberModel.value.photo = data.fileList.length > 0 ? data.fileList[0].file : null
}

const handleSave = async () => {
  if (loading.value || submitLoading.value) return;
  if (submitValidation(memberModel.value, 'team').length) return;

  const formData = new FormData()
  formData.append('full_name', memberModel.value.full_name)
  formData.append('description', memberModel.value.description || '')

  try {
    submitLoading.value = true
    if (isEditMode.value) {

      await store.UpdateTeamMember(memberModel.value.id, formData)
      if (memberModel.value.photo) {
        const photoData = new FormData()
        photoData.append('photo', memberModel.value.photo)
        await store.UpdatePhotoMember(memberModel.value.id, photoData)
      }
      message.success('Данные обновлены')
    } else {
      await store.AddTeamMember(formData)
      message.success('Сотрудник добавлен')
    }
    showModal.value = false
    await store.FetchTeam()
  } catch (e) {
    const { message: feedback } = applyApiErrors(e, memberModel.value, 'Ошибка при сохранении');
    if (feedback) message.error(feedback);
    console.error(e)
  } finally {
    submitLoading.value = false
  }
}

const handleRemove = (options) => {
  const { file } = options;

  if (file.id !== 'existing-photo') {
    memberModel.value.photo = null;
    return true;
  }

  return new Promise((resolve) => {
    dialog.warning({
      title: 'Удаление фото',
      content: 'Вы уверены, что хотите полностью удалить фото этого элемента с сервера?',
      positiveText: 'Удалить',
      negativeText: 'Отмена',
      onPositiveClick: async () => {
        try {
          submitLoading.value = true;
          await store.DeletePhotoMember(memberModel.value.id);

          message.success('Фото удалено с сервера');
          memberModel.value.photo_url = '';

          await store.FetchCulturalSpace();
          resolve(true);
        } catch (e) {
          console.error(e);
          message.error(getApiErrorMessage(e, 'Ошибка при удалении фото'));
          resolve(false);
        } finally {
          submitLoading.value = false;
        }
      },
      onNegativeClick: () => resolve(false)
    });
  });
};

const handleDelete = async () => {
  if (confirm('Удалить этого сотрудника?')) {
    try {
      submitLoading.value = true
      await store.DeleteTeamMember(memberModel.value.id)
      message.success('Удалено')
      showModal.value = false
      await store.FetchTeam()
    } catch (e) {
      message.error(getApiErrorMessage(e, 'Ошибка при удалении'))
    } finally {
      submitLoading.value = false
    }
  }
}

onMounted(() => {
  loading.value = true
  store.FetchTeam().catch(e => message.error(getApiErrorMessage(e, 'Ошибка загрузки данных'))).finally(() => loading.value = false)
})

watch(showModal, resetValidation);
</script>

<style scoped>
:deep(.n-data-table-tr:hover) {
  background-color: rgba(255, 108, 54, 0.05) !important;
}
</style>
