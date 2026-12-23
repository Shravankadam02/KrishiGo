import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
})

// Request interceptor — attach token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor — handle 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname
      const isAuthPage = ['/login', '/verify-otp', '/admin-login'].includes(path)
      if (!isAuthPage) {
        localStorage.removeItem('token')
        localStorage.removeItem('krishigo-auth')
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api