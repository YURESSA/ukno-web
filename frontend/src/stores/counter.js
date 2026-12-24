import { defineStore } from 'pinia'
import axios from 'axios'
// import router from '@/router'

const configuredBaseUrl = import.meta.env.VITE_FRONTEND_URL || globalThis.location?.origin || 'http://localhost:8000'

// Keep one trailing slash because media paths and part of the API calls are
// stored as relative paths (for example, "media/uploads/..."). In production
// VITE_FRONTEND_URL is optional: the frontend talks to the same origin.
export const baseUrl = `${configuredBaseUrl.replace(/\/+$/, '')}/`

export function resolveMediaUrl(path) {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  return `${baseUrl}${String(path).replace(/^\/+/, '')}`
}

export const useDataStore = defineStore('data', {
  state: () => ({
    auth_key: '',
    role: '',
    excursions: [],
    residentExcursions: [],
    residentAnalytics: null,
    excursionDetail: [],
    profileData: [],
    reservationsData: [],
    newsData: [],
    partnersData: [],
    excursionsStats: [],
    users: [],
    categories: [],
    format: [],
    age: [],
    adminExcursions: [],
    adminReservations: [],
    teamData: [],
    project: [],
    culturalSpace: [],
    history: [],
    requisitesData: []
  }),
  actions: {
    setTokenRole(auth_key, role) {
      this.$patch(state => {
        if (state.auth_key !== auth_key) state.profileData = []
        state.auth_key = auth_key
        state.role = role
      })
    },
    clearTokenRole() {
      this.$reset()
      this.$persist?.()
    },
    deletEvent() {
      this.residentExcursions = []
    },
    async PostNewUser(jsonData) {
      try {
        await axios.post(`${baseUrl}api/user/register`, jsonData, {
          headers: {
            'Content-Type': 'application/json',
          },
        })
      } catch (error) {
        console.error('Ошибка при регистрации:', error.response?.data || error.message)
        throw error
      }
    },
    async PostLoginUser(jsonData) {
      try {
        const response = await axios.post(`${baseUrl}api/login`, jsonData, {
          headers: {
            'Content-Type': 'application/json',
          },
        })
        this.setTokenRole(response.data.access_token, response.data.role)
      } catch (error) {
        console.error('Ошибка при входе:', error.response?.data || error.message)
        throw error
      }
    },
    async PostLoginResident(jsonData) {
      try {
        const response = await axios.post(`${baseUrl}api/resident/login`, jsonData, {
          headers: {
            'Content-Type': 'application/json',
          },
        })
        this.setTokenRole(response.data.access_token, response.data.role)
      } catch (error) {
        console.error('Ошибка при входе резидента:', error.response?.data || error.message)
        throw error
      }
    },
    async PutPassword(passwords) {
      const endpoints = {
        user: 'api/user/profile/password',
        resident: 'api/resident/profile',
        admin: 'api/admin/profile',
      }
      if (!Object.hasOwn(endpoints, this.role)) throw new Error('Unknown profile role')

      await axios.put(baseUrl + endpoints[this.role], passwords, {
        headers: { Authorization: 'Bearer ' + this.auth_key },
        passwordChange: true,
      })
    },
    async PostLoginAdmin(jsonData) {
      try {
        const response = await axios.post(`${baseUrl}api/admin/login`, jsonData, {
          headers: {
            'Content-Type': 'application/json',
          },
        })
        this.setTokenRole(response.data.access_token, response.data.role)
      } catch (error) {
        console.error('Ошибка при входе:', error.response?.data || error.message)
        throw error
      }
    },
    async PostResetPasswordRequest(jsonData) {
      try {
        const response = await axios.post(`${baseUrl}api/user/password-reset-request`, jsonData, {
          headers: {
            'Content-Type': 'application/json',
          },
        })
        return response.data
      } catch (error) {
        console.error('Ошибка при запросе сброса пароля:', error.response?.data || error.message)
        throw error
      }
    },
    async PostResetPassword(jsonData) {
      try {
        const response = await axios.post(`${baseUrl}api/user/password-reset`, jsonData, {
          headers: {
            'Content-Type': 'application/json',
          },
        })
        return response.data
      } catch (error) {
        console.error('Ошибка при сбросе пароля:', error.response?.data || error.message)
        throw error
      }
    },
    async FetchExcursions(params, signal) {
      const response = await axios.get(`${baseUrl}api/user/excursions`, { params, signal })
      if (!signal?.aborted) this.excursions = response.data
    },
    async GetFilterExcursions(query) {
      return this.FetchExcursions(new URLSearchParams(query))
    },
    async FetchExcursionDetail(excursionId, signal) {
      const response = await axios.get(`${baseUrl}api/user/excursions_detail/${excursionId}`, { signal })
      return response.data
    },
    async FetchExcursionDetailResident(excursion_id) {
      try {
        const response = await axios.get(`${baseUrl}api/resident/excursions/${excursion_id}`,
          {
            headers: {
              'Authorization': `Bearer ${this.auth_key}`
            }
          }
        );
        this.excursionDetail = response.data
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async PostReservation(jsonData) {
      try {
        const response = await axios.post(`${baseUrl}api/user/v2/reservations`, jsonData, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
            'Content-Type': 'application/json',
          },
        })
        if (response.data.payment_url) {
          window.location.href = response.data.payment_url;
        }
      } catch (error) {
        console.error('Ошибка при бронировании:', error.response?.data || error.message)
        throw error
      }
    },
    async GetProfile() {
      try {
        const response = await axios.get(`${baseUrl}api/user/profile`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        this.profileData = response.data
      } catch (error) {
        console.error('Ошибка при получении данных профиля:', error.response?.data || error.message)
        throw error
      }
    },
    async GetAdminProfile() {
      try {
        const response = await axios.get(`${baseUrl}api/admin/profile`, {
          headers: { Authorization: `Bearer ${this.auth_key}` },
        })
        this.profileData = response.data
      } catch (error) {
        console.error('Ошибка при получении профиля администратора:', error.response?.data || error.message)
        throw error
      }
    },
    async GetResidentProfile() {
      try {
        const response = await axios.get(`${baseUrl}api/resident/profile`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        this.profileData = response.data
      } catch (error) {
        console.error('Ошибка при получении данных профиля:', error.response?.data || error.message)
        throw error
      }
    },
    async FetchResidentAnalytics() {
      try {
        const response = await axios.get(`${baseUrl}api/resident/analytics`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        this.residentAnalytics = response.data
      } catch (error) {
        console.error('Ошибка при получении аналитики резидента:', error.response?.data || error.message)
        throw error
      }
    },
    async GetUserReservations() {
      try {
        const response = await axios.get(`${baseUrl}api/user/reservations`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        this.reservationsData = response.data
      } catch (error) {
        console.error(
          'Ошибка при получении данных бронирования:',
          error.response?.data || error.message,
        )
        throw error
      }
    },
    async DeleteReservation(delet_id) {
      try {
        const jsonData = JSON.stringify(delet_id)
        await axios.delete(`${baseUrl}api/user/v2/reservations`, {
          data: jsonData,
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
            'Content-Type': 'application/json',
          },
        })
      } catch (error) {
        console.error(
          'Ошибка при удалении данных бронирования:',
          error.response?.data || error.message,
        )
        throw error
      }
    },
    async PostNewEvent(formData) {
      try {
        await axios.post(`${baseUrl}api/resident/excursions`, formData, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
            'Content-Type': 'multipart/form-data',
          },
        })
      } catch (error) {
        console.error('Ошибка при создании:', error.response?.data || error.message)
        throw error
      }
    },
    async FetchResidentEvents() {
      try {
        const response = await axios.get(`${baseUrl}api/resident/excursions`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        this.residentExcursions = response.data
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async DeletEvent(eventId) {
      try {
        await axios.delete(
          `${baseUrl}api/resident/excursions/${eventId}`,
          {
            headers: {
              Authorization: `Bearer ${this.auth_key}`,
            },
          },
        )
      } catch (error) {
        console.error('Ошибка при удалении:', error.response?.data || error.message)
        throw error
      }
    },
    async DeleteSession(eventId, sessionId) {
      try {
        await axios.delete(
          `${baseUrl}api/resident/excursions/${eventId}/sessions/${sessionId}`,
          {
            headers: {
              Authorization: `Bearer ${this.auth_key}`,
            },
          },
        )
      } catch (error) {
        console.error('Ошибка при удалении:', error.response?.data || error.message)
        throw error
      }
    },
    async DeletePhoto(eventId, photoId) {
      try {
        await axios.delete(
          `${baseUrl}api/resident/excursions/${eventId}/photos/${photoId}`,
          {
            headers: {
              Authorization: `Bearer ${this.auth_key}`,
            },
          },
        )
      } catch (error) {
        console.error('Ошибка при удалении фото:', error.response?.data || error.message)
        throw error
      }
    },
    async PatchSessionData(excursion_id, jsonData) {
      try {
        return await axios.patch(`${baseUrl}api/resident/excursions/${excursion_id}`, jsonData, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
            'Content-Type': 'application/json'
          },
        })
      } catch (error) {
        console.error('Ошибка при обновлении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async PostNewPhoto(excursion_id, formData) {
      try {
        return await axios.post(`${baseUrl}api/resident/excursions/${excursion_id}/photos`, formData, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
      } catch (error) {
        console.error('Ошибка при добавлении фото:', error.response?.data || error.message)
        throw error
      }
    },
    async PatchResidentSession(excursionId, sessionId, payload) {
      return axios.patch(`${baseUrl}api/resident/excursions/${excursionId}/sessions/${sessionId}`, payload, {
        headers: { Authorization: `Bearer ${this.auth_key}` },
      })
    },
    async PostNewSession(excursion_id, jsonData) {
      try {
        return await axios.post(`${baseUrl}api/resident/excursions/${excursion_id}/sessions`, jsonData, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
            'Content-Type': 'application/json'
          },
        })
      } catch (error) {
        console.error('Ошибка при создании:', error.response?.data || error.message)
        throw error
      }
    },
    async ReorderResidentPhotos(excursionId, photoIds) {
      return axios.put(`${baseUrl}api/resident/excursions/${excursionId}/photos/order`, { photo_ids: photoIds }, {
        headers: { Authorization: `Bearer ${this.auth_key}` },
      })
    },
    async FetchNews() {
      try {
        const response = await axios.get(`${baseUrl}api/user/news`)
        this.newsData = response.data
      } catch (error) {
        console.error('Ошибка при получении новостей:', error.response?.data || error.message)
        throw error
      }
    },
    async FetchPartners() {
      try {
        const response = await axios.get(`${baseUrl}api/references/partners`)
        this.partnersData = response.data
      } catch (error) {
        console.error('Ошибка при получении партнёров:', error.response?.data || error.message)
        throw error
      }
    },
    async FetchExcursionsStats(){
      try {
        const response = await axios.get(`${baseUrl}api/references/excursion-stats`)
        this.excursionsStats = response.data
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    // Админка
    async FetchUsers(){
      try {
        const response = await axios.get(`${baseUrl}api/admin/users`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        this.users = response.data
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async PostAdminNewUser(jsonData) {
      try {
        await axios.post(`${baseUrl}api/admin/users`, jsonData, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
            'Content-Type': 'application/json'
          },
        })
      } catch (error) {
        console.error('Ошибка при создании:', error.response?.data || error.message)
        throw error
      }
    },
    async PutAdminUser(jsonData, email) {
      try {
        await axios.put(`${baseUrl}api/admin/users/detail/${encodeURIComponent(email)}`, jsonData, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
            'Content-Type': 'application/json',
          },
        })
      } catch (error) {
        console.error('Ошибка при смене данных пользователя:', error.response?.data || error.message)
        throw error
      }
    },
    async DeleteAdminUser(email) {
      try {
        await axios.delete(
          `${baseUrl}api/admin/users/detail/${encodeURIComponent(email)}`,
          {
            headers: {
              Authorization: `Bearer ${this.auth_key}`,
            },
          },
        )
      } catch (error) {
        console.error('Ошибка при удалении :', error.response?.data || error.message)
        throw error
      }
    },
    async FetchCategories(){
      try {
        const response = await axios.get(`${baseUrl}api/references/categories`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        console.log('Данные успешно получены:', response.data)
        this.categories = response.data
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async deleteCatigories(id) {
      try {
        const response = await axios.delete(
          `${baseUrl}api/references/categories/${id}`,
          {
            headers: {
              Authorization: `Bearer ${this.auth_key}`,
            },
          },
        )
        console.log('Категория успешно удален:', response.data)
      } catch (error) {
        console.error('Ошибка при удалении категории:', error.response?.data || error.message)
        throw error
      }
    },
    async PostAdminNewCategories(jsonData) {
      try {
        const response = await axios.post(`${baseUrl}api/references/categories`, jsonData, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
            'Content-Type': 'application/json'
          },
        })
        console.log('Категория успешно добавлена:', response.data)
      } catch (error) {
        console.error('Ошибка при создании:', error.response?.data || error.message)
        throw error
      }
    },
    async FetchFormat(){
      try {
        const response = await axios.get(`${baseUrl}api/references/format-types`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        console.log('Данные успешно получены:', response.data)
        this.format = response.data
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async PostAdminNewFormat(jsonData) {
      try {
        const response = await axios.post(`${baseUrl}api/references/format-types`, jsonData, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
            'Content-Type': 'application/json'
          },
        })
        console.log('Формат успешно добавлен:', response.data)
      } catch (error) {
        console.error('Ошибка при создании:', error.response?.data || error.message)
        throw error
      }
    },
    async deleteFormat(id) {
      try {
        const response = await axios.delete(
          `${baseUrl}api/references/format-types/${id}`,
          {
            headers: {
              Authorization: `Bearer ${this.auth_key}`,
            },
          },
        )
        console.log('Формат успешно удален:', response.data)
      } catch (error) {
        console.error('Ошибка при удалении формата:', error.response?.data || error.message)
        throw error
      }
    },
    async FetchAge(){
      try {
        const response = await axios.get(`${baseUrl}api/references/age-categories`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        console.log('Данные успешно получены:', response.data)
        this.age = response.data
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async PostAdminNewAge(jsonData) {
      try {
        const response = await axios.post(`${baseUrl}api/references/age-categories`, jsonData, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
            'Content-Type': 'application/json'
          },
        })
        console.log('Возраст успешно добавлен:', response.data)
      } catch (error) {
        console.error('Ошибка при создании:', error.response?.data || error.message)
        throw error
      }
    },
    async deleteAge(id) {
      try {
        const response = await axios.delete(
          `${baseUrl}api/references/age-categories/${id}`,
          {
            headers: {
              Authorization: `Bearer ${this.auth_key}`,
            },
          },
        )
        console.log('Возраст успешно удален:', response.data)
      } catch (error) {
        console.error('Ошибка при удалении возраста:', error.response?.data || error.message)
        throw error
      }
    },
    async ApproveEvent(id, payload = {}) {
      return axios.post(`${baseUrl}api/admin/excursions/${id}/approve`, payload, {
        headers: { Authorization: `Bearer ${this.auth_key}` },
      })
    },
    async ReturnEvent(id, comment) {
      return axios.post(`${baseUrl}api/admin/excursions/${id}/return`, { comment }, {
        headers: { Authorization: `Bearer ${this.auth_key}` },
      })
    },
    async SubmitEvent(id) {
      return axios.post(`${baseUrl}api/resident/excursions/${id}/submit`, undefined, {
        headers: { Authorization: `Bearer ${this.auth_key}` },
      })
    },
    async FetchAdminExcursion(){
      try {
        const response = await axios.get(`${baseUrl}api/admin/excursions`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        this.adminExcursions = response.data
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async PostAdminNewExcursion(jsonData) {
      try {
        const response = await axios.post(`${baseUrl}api/admin/excursions`, jsonData, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
            'Content-Type': 'application/json'
          },
        })
        console.log('Экскурсия успешно добавлена:', response.data)
      } catch (error) {
        console.error('Ошибка при создании события:', error.response?.data || error.message)
        throw error
      }
    },
    async deleteAdminExcursion(id) {
      try {
        const response = await axios.delete(
          `${baseUrl}api/admin/excursions/${id}`,
          {
            headers: {
              Authorization: `Bearer ${this.auth_key}`,
            },
          },
        )
        console.log('Событие успешно удалено:', response.data)
      } catch (error) {
        console.error('Ошибка при удалении события:', error.response?.data || error.message)
        throw error
      }
    },
    async PostNewExcursion(formData) {
      try {
        const dto = JSON.parse(formData.get('data'))
        console.log('DTO to backend:', dto, typeof dto.category_id, dto.category_id)
        const response = await axios.post(`${baseUrl}api/admin/excursions`, formData, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
            'Content-Type': 'multipart/form-data',
          },
        })
        console.log('Upload success:', response.data)
      } catch (error) {
        console.error('Ошибка при создании:', error.response?.data || error.message)
        console.error('status', error.response?.status)
        console.error('data', error.response?.data)
        throw error
      }
    },

    async PatchExcursion(excursionId, payload) {
      return axios.patch(`${baseUrl}api/admin/excursions/${excursionId}`, payload, {
        headers: {
          Authorization: `Bearer ${this.auth_key}`,
          'Content-Type': 'application/json'
        }
      })
    },

    async PostExcursionPhoto(excursionId, file) {
      const fd = new FormData()
      fd.append('photo', file)
      return axios.post(`${baseUrl}api/admin/excursions/${excursionId}/photos`, fd, {
        headers: { Authorization: `Bearer ${this.auth_key}` }
      })
    },

    async DeleteExcursionPhoto(excursionId, photoId) {
      return axios.delete(`${baseUrl}api/admin/excursions/${excursionId}/photos/${photoId}`, {
        headers: { Authorization: `Bearer ${this.auth_key}` }
      })
    },

    async PostExcursionSession(excursionId, payload) {
      return axios.post(`${baseUrl}api/admin/excursions/${excursionId}/sessions`, payload, {
        headers: { Authorization: `Bearer ${this.auth_key}` }
      })
    },

    async PatchExcursionSession(excursionId, sessionId, payload) {
      return axios.patch(`${baseUrl}api/admin/excursions/${excursionId}/sessions/${sessionId}`, payload, {
        headers: { Authorization: `Bearer ${this.auth_key}` }
      })
    },

    async DeleteExcursionSession(excursionId, sessionId) {
      return axios.delete(`${baseUrl}api/admin/excursions/${excursionId}/sessions/${sessionId}`, {
        headers: { Authorization: `Bearer ${this.auth_key}` }
      })
    },
    async FetchAdminNews() {
      try {
        const response = await axios.get(`${baseUrl}api/admin/news`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        console.log('Данные успешно получены:', response.data)
        this.newsData = response.data
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async PostAdminNews(formData) {
      return axios.post(`${baseUrl}api/admin/news`, formData, {
        headers: { Authorization: `Bearer ${this.auth_key}` }
      })
    },
    async PutAdminNews(newsId, formData) {
      try {
        const response = await axios.put(`${baseUrl}api/admin/news/${newsId}`, formData, {
          headers: { Authorization: `Bearer ${this.auth_key}` }
        })
        console.log('Успешная смена данных новости:', response.data)
      } catch (error) {
        console.error('Ошибка при смене данных новости:', error.response?.data || error.message)
        throw error
      }
    },
    async DeleteAdminNews(newsId) {
      const apiBase = baseUrl.replace(/\/$/, '');
      return axios.delete(`${apiBase}/api/admin/news/${newsId}`, {
        headers: { Authorization: `Bearer ${this.auth_key}` }
      });
    },

    async DeleteAdminNewsPhoto(newsId, photoId) {
      const apiBase = baseUrl.replace(/\/$/, '');
      return axios.delete(`${apiBase}/api/admin/news/${newsId}/photos/${photoId}`, {
        headers: { Authorization: `Bearer ${this.auth_key}` }
      });
    },

    async PostAdminNewsPhoto(newsId, file) {
      const formData = new FormData();
      formData.append('photo', file);

      return axios.post(`${baseUrl}api/admin/news/${newsId}/photos`, formData, {
        headers: { Authorization: `Bearer ${this.auth_key}` }
      });
    },

    async checkAdminTicket(ticket) {
      const { data } = await axios.post(`${baseUrl}api/admin/reservations/tickets/check`, { ticket }, {
        headers: { Authorization: `Bearer ${this.auth_key}` },
        timeout: 15000,
      })
      return data.ticket
    },

    async admitAdminTicket(admission) {
      const { data } = await axios.post(`${baseUrl}api/admin/reservations/tickets/check-in`, admission, {
        headers: { Authorization: `Bearer ${this.auth_key}` },
        timeout: 15000,
      })
      return data
    },

    async FetchAdminReservations() {
      try {
        const response = await axios.get(`${baseUrl}api/admin/reservations`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        this.adminReservations = response.data
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },

    async ExportAdminReservations(params) {
      const { data, headers } = await axios.get(`${baseUrl}api/admin/reservations/export`, {
        headers: { Authorization: `Bearer ${this.auth_key}` },
        params,
        responseType: 'arraybuffer',
        transformResponse: [(body, responseHeaders) => {
          if (responseHeaders['content-type']?.includes('json')) {
            try {
              return JSON.parse(new TextDecoder().decode(body))
            } catch {
              return body
            }
          }
          return body
        }],
      })
      const mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      if (headers['content-type']?.split(';')[0] !== mimeType || !data?.byteLength) {
        throw new Error('Expected a reservations spreadsheet')
      }
      return new Blob([data], { type: mimeType })
    },


    async FetchAdminReservationDetails(id) {
      try {
        const response = await axios.get(`${baseUrl}api/admin/reservations/${id}`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        console.log('Данные успешно получены:', response.data)
        return response.data
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },

    async DeleteAdminReservation(reservationId) {
      const apiBase = baseUrl.replace(/\/$/, '')
      return axios.delete(`${apiBase}/api/admin/reservations/${reservationId}`, {
        headers: { Authorization: `Bearer ${this.auth_key}` }
      })
    },
    async FetchTeam() {
      try {
        const response = await axios.get(`${baseUrl}api/references/team`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        console.log('Данные успешно получены:', response.data)
        this.teamData = Array.isArray(response.data) ? response.data : []
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async AddTeamMember(formData) {
      try {
        const response = await axios.post(`${baseUrl}api/references/team`, formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
            'Authorization': `Bearer ${this.auth_key}`,
          },
        });
        await this.FetchTeam();
        return response.data;
      } catch (error) {
        console.error('Ошибка при добавлении:', error.response?.data || error.message);
        throw error;
      }
    },
    async UpdatePhotoMember(id, formData) {
      try {
        const response = await axios.post(`${baseUrl}api/references/team/${id}/photo`, formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
            'Authorization': `Bearer ${this.auth_key}`,
          },
        });
        await this.FetchTeam();
        return response.data;
      } catch (error) {
        console.error('Ошибка при добавлении:', error.response?.data || error.message);
        throw error;
      }
    },
    async UpdateTeamMember(id, formData) {
      try {
        const response = await axios.put(`${baseUrl}api/references/team/${id}`, formData, {
          headers: { Authorization: `Bearer ${this.auth_key}` }
        });
        console.log('Успешная смена данных:', response.data)
        await this.FetchTeam();
      } catch (error) {
        console.error('Ошибка при смене данных:', error.response?.data || error.message)
        throw error
      }
    },
    async DeletePhotoMember(id) {
      try {
        await axios.delete(`${baseUrl}api/references/team/${id}/photo`, {
          headers: {
            'Authorization': `Bearer ${this.auth_key}`,
          },
        });
        await this.FetchTeam();
      } catch (error) {
        console.error('Ошибка при удалении:', error.response?.data || error.message);
        throw error;
      }
    },
    async DeleteTeamMember(id) {
      try {
        await axios.delete(`${baseUrl}api/references/team/${id}`, {
          headers: {
            'Authorization': `Bearer ${this.auth_key}`,
          },
        });
        await this.FetchTeam();
      } catch (error) {
        console.error('Ошибка при удалении:', error.response?.data || error.message);
        throw error;
      }
    },
    async FetchCulturalSpace() {
      try {
        const response = await axios.get(`${baseUrl}api/references/cultural-space`)
        this.culturalSpace = response.data
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async AddCulturalSpace(formData) {
      try {
        const response = await axios.post(`${baseUrl}api/references/cultural-space`, formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
            'Authorization': `Bearer ${this.auth_key}`,
          },
        });
        await this.FetchCulturalSpace();
        return response.data;
      } catch (error) {
        console.error('Ошибка при добавлении:', error.response?.data || error.message);
        throw error;
      }
    },
    async UpdateCulturalSpaceText(id, payload) {
      try {
        const response = await axios.put(`${baseUrl}api/references/cultural-space/${id}`, payload, {
          headers: { Authorization: `Bearer ${this.auth_key}` }
        });
        console.log('Успешная смена данных:', response.data)
        await this.FetchCulturalSpace();
      } catch (error) {
        console.error('Ошибка при смене данных:', error.response?.data || error.message)
        throw error
      }
    },
    async UpdateCulturalSpacePhoto(id, formData) {
      try {
        const response = await axios.post(`${baseUrl}api/references/cultural-space/${id}/photo`, formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
            'Authorization': `Bearer ${this.auth_key}`,
          },
        });
        await this.FetchCulturalSpace();
        return response.data;
      } catch (error) {
        console.error('Ошибка при добавлении:', error.response?.data || error.message);
        throw error;
      }
    },
    async DeleteCulturalSpacePhoto(id) {
      try {
        await axios.delete(`${baseUrl}api/references/cultural-space/${id}/photo`, {
          headers: {
            'Authorization': `Bearer ${this.auth_key}`,
          },
        });
      } catch (error) {
        console.error('Ошибка при удалении:', error.response?.data || error.message);
        throw error;
      }
    },
    async DeleteCulturalSpace(id) {
      return await axios.delete(`${baseUrl}api/references/cultural-space/${id}`, {
        headers: { Authorization: `Bearer ${this.auth_key}` },
      })
    },
    async FetchProject() {
      try {
        const response = await axios.get(`${baseUrl}api/references/projects`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        this.project = response.data
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async AddProject(payload) {
      try {
        const response = await axios.post(`${baseUrl}api/references/projects`, payload, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        this.project = response.data
        await this.FetchProject();
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async UpdateProject(id, payload) {
      try {
        const response = await axios.put(`${baseUrl}api/references/projects/${id}`, payload, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        this.project = response.data
        await this.FetchProject();
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async DeleteProject(id) {
      try {
        await axios.delete(`${baseUrl}api/references/projects/${id}`, {
          headers: {
            Authorization: `Bearer ${this.auth_key}`,
          },
        })
        await this.FetchProject();
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async FetchHistory() {
      try {
        const response = await axios.get(`${baseUrl}api/references/history`)
        this.history = Array.isArray(response.data) ? response.data : []
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async AddHistory(payload) {
      try {
        const response = await axios.post(`${baseUrl}api/references/history`, payload, {
          headers: { Authorization: `Bearer ${this.auth_key}` }
        })
        await this.FetchHistory();
        return response.data
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async UpdateHistory(id, payload) {
      try {
        await axios.put(`${baseUrl}api/references/history/${id}`, payload, {
          headers: { Authorization: `Bearer ${this.auth_key}` }
        })
        await this.FetchHistory();
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async DeleteHistory(id) {
      try {
        await axios.delete(`${baseUrl}api/references/history/${id}`, {
          headers: { Authorization: `Bearer ${this.auth_key}` }
        })
        await this.FetchHistory();
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async AddPartner(formData) {
      try {
        await axios.post(`${baseUrl}api/references/partners`, formData, {
        headers: { Authorization: `Bearer ${this.auth_key}` }
      })
        await this.FetchPartners();
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async UpdatePartner(id, formData) {
      try {
        await axios.put(`${baseUrl}api/references/partners/${id}`, formData, {
        headers: { Authorization: `Bearer ${this.auth_key}` }
      })
        await this.FetchPartners();
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async UpdatePartnerPhoto(id, formData) {
      try {
        await axios.post(`${baseUrl}api/references/partners/${id}/photo`, formData, {
        headers: { Authorization: `Bearer ${this.auth_key}` }
      })
        await this.FetchPartners();
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async DeletePartnerPhoto(id) {
      try {
        await axios.delete(`${baseUrl}api/references/partners/${id}/photo`, {
        headers: { Authorization: `Bearer ${this.auth_key}` }
      })
        await this.FetchPartners();
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async DeletePartner(id) {
      try {
        await axios.delete(`${baseUrl}api/references/partners/${id}`, {
        headers: { Authorization: `Bearer ${this.auth_key}` }
      })
        await this.FetchPartners();
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async FetchRequisites() {
      try {
        const response = await axios.get(`${baseUrl}api/references/requisites`)
        this.requisitesData = response.data
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async AddRequisite(formData) {
      try {
        await axios.post(`${baseUrl}api/references/requisites`, formData, {
          headers: { Authorization: `Bearer ${this.auth_key}` }
        })
        await this.FetchRequisites();
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async UpdateRequisite(id, formData) {
      try {
        await axios.put(`${baseUrl}api/references/requisites/${id}`, formData, {
          headers: { Authorization: `Bearer ${this.auth_key}` }
        })
        await this.FetchRequisites();
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async UpdateRequisiteFile(id, formData) {
      try {
        await axios.post(`${baseUrl}api/references/requisites/${id}/file`, formData, {
          headers: { Authorization: `Bearer ${this.auth_key}` }
        })
        await this.FetchRequisites();
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async DeleteRequisiteFile(id) {
      try {
        await axios.delete(`${baseUrl}api/references/requisites/${id}/file`, {
          headers: { Authorization: `Bearer ${this.auth_key}` }
        })
        await this.FetchPartners();
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
    async DeleteRequisite(id) {
      try {
        await axios.delete(`${baseUrl}api/references/requisites/${id}`, {
          headers: { Authorization: `Bearer ${this.auth_key}` }
        })
        await this.FetchPartners();
      } catch (error) {
        console.error('Ошибка при получении данных:', error.response?.data || error.message)
        throw error
      }
    },
  },
  getters: {
    getProfileData: (state) => state.profileData,
    getExcursions: (state) => state.excursions,
    getExcursionDetail: (state) => state.excursionDetail,
    getResidentEvents: (state) => state.residentExcursions,
    getResidentAnalytics: (state) => state.residentAnalytics,
    getNews: (state) => state.newsData,
    getPartners: (state) => state.partnersData,
    getExcursionsStats: (state) => state.excursionsStats,
    getUsers: (state) => (state).users,
    getCategories: (state) => (state).categories,
    getFormat: (state) => (state).format,
    getAge: (state) => state.age,
    getAdminExcursion: (state) => state.adminExcursions,
    getAdminreservation: (state) => state.adminReservations,
    getTeamData: (s) => s.teamData,
    getProject: (s) => s.project,
    getCulturalSpace: (s) => s.culturalSpace,
    getHistory: (s) => s.history,
    getRequisites: (s) => s.requisitesData
  },
  persist: {
    key: 'data-store',
    storage: window.localStorage,
    pick: ['auth_key', 'role', 'profileData', 'excursionsStats'],
    afterHydrate: ({ store }) => {
      if (!store.auth_key) store.profileData = []
      store.$persist()
    },
  },
})
