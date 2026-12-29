import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import api from '../api/axiosInstance.js'
import { buildQueryString, getErrorMessage } from '../utils/helpers.js'

export const fetchMyCandidates = createAsyncThunk(
  'candidates/fetchMine',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await api.get(`/candidates${buildQueryString(params)}`)
      return response.data.data
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, 'Failed to fetch CRM candidates'))
    }
  }
)

export const fetchDashboardStats = createAsyncThunk('candidates/fetchStats', async (_, { rejectWithValue }) => {
  try {
    const response = await api.get('/dashboard/stats')
    return response.data.data
  } catch (error) {
    return rejectWithValue(getErrorMessage(error, 'Failed to fetch CRM dashboard stats'))
  }
})

const initialState = {
  items: [],
  pagination: null,
  stats: null,
  status: 'idle',
  statsStatus: 'idle',
  error: null
}

const candidateSlice = createSlice({
  name: 'candidates',
  initialState,
  reducers: {
    clearCandidateState: () => initialState
  },
  extraReducers: (builder) => {
    builder
      .addCase('auth/login/fulfilled', () => initialState)
      .addCase('auth/logout/fulfilled', () => initialState)
      .addCase('auth/logout/rejected', () => initialState)
      .addCase('auth/clearAuth', () => initialState)
      .addCase('auth/refresh/rejected', () => initialState)
      .addCase(fetchMyCandidates.pending, (state, action) => {
        state.listRequest = action.meta.requestId
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchMyCandidates.fulfilled, (state, action) => {
        if (state.listRequest !== action.meta.requestId) return
        state.listRequest = null
        state.status = 'succeeded'
        state.items = action.payload?.candidates || []
        state.pagination = action.payload?.pagination || null
      })
      .addCase(fetchMyCandidates.rejected, (state, action) => {
        if (state.listRequest !== action.meta.requestId) return
        state.listRequest = null
        state.status = 'failed'
        state.error = action.payload
      })
      .addCase(fetchDashboardStats.pending, (state, action) => {
        state.statsRequest = action.meta.requestId
        state.statsStatus = 'loading'
      })
      .addCase(fetchDashboardStats.fulfilled, (state, action) => {
        if (state.statsRequest !== action.meta.requestId) return
        state.statsRequest = null
        state.statsStatus = 'succeeded'
        state.stats = action.payload
      })
      .addCase(fetchDashboardStats.rejected, (state, action) => {
        if (state.statsRequest !== action.meta.requestId) return
        state.statsRequest = null
        state.statsStatus = 'failed'
        state.error = action.payload
      })
  }
})

export const { clearCandidateState } = candidateSlice.actions
export default candidateSlice.reducer
