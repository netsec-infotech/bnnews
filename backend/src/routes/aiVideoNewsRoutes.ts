import { Router } from 'express';
import { Role } from '@prisma/client';
import { authenticate, requireRole } from '../middleware/auth.js';
import { uploadMiddleware } from '../middleware/upload.js';
import {
  getStudioDashboard,
  getNewsSourcesForStudio,
  handleGenerateScript,
  handleGenerateAudio,
  handleGenerateVideo,
  getJobs,
  getJobById,
  handleRetryJob,
  handleCancelJob,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject,
  approveProject,
  publishProject,
  uploadManualMediaForProject,
  getAnchors,
  updateAnchor,
  getVoices,
  handleCloneVoice,
  handleTestVoice,
  handleDeleteVoice,
  getProvidersConfig,
  saveProvidersConfig,
  getProvidersHealthStatus,
  validateGoogleProvider,
  getGoogleDiagnostics,
  testGoogleVideoGeneration,
  testStandardGujaratiVoice,
  downloadSubtitleSrt,
} from '../controllers/aiVideoNewsController.js';

const router = Router();

// All AI Video News Studio endpoints require valid JWT authentication
router.use(authenticate);

const studioEditors = requireRole(Role.SUPER_ADMIN, Role.ADMIN, Role.EDITOR);
const studioAdmins = requireRole(Role.SUPER_ADMIN, Role.ADMIN);

// Dashboard & News Selection
router.get('/dashboard', getStudioDashboard);
router.get('/news-sources', getNewsSourcesForStudio);

// Generation Pipeline
router.post('/generate-script', studioEditors, handleGenerateScript);
router.post('/generate-audio', studioEditors, handleGenerateAudio);
router.post('/generate-video', studioEditors, handleGenerateVideo);

// Background Jobs Queue
router.get('/jobs', getJobs);
router.post('/jobs', studioEditors, handleGenerateVideo);
router.get('/jobs/:id', getJobById);
router.post('/jobs/:id/retry', studioEditors, handleRetryJob);
router.post('/jobs/:id/cancel', studioEditors, handleCancelJob);

// Video Projects & Library
router.get('/videos', getProjects);
router.get('/videos/:id', getProjectById);
router.put('/videos/:id', studioEditors, updateProject);
router.delete('/videos/:id', studioAdmins, deleteProject);
router.post('/videos/:id/approve', studioEditors, approveProject);
router.post('/videos/:id/publish', studioEditors, publishProject);
router.post('/videos/:id/upload-media', studioEditors, uploadMiddleware.single('file'), uploadManualMediaForProject);
router.get('/videos/:id/download/srt', downloadSubtitleSrt);

// Permanent AI Anchors (Anaya & Dhruv)
router.get('/anchors', getAnchors);
router.put('/anchors/:id', studioAdmins, updateAnchor);

// Voice Studio & Cloning
router.get('/voices', getVoices);
router.post('/voices/clone', studioEditors, uploadMiddleware.single('sample'), handleCloneVoice);
router.post('/voices/test-standard', studioEditors, testStandardGujaratiVoice);
router.post('/voices/:id/test', studioEditors, handleTestVoice);
router.delete('/voices/:id', studioAdmins, handleDeleteVoice);

// AI Provider Settings & Health
router.get('/providers', studioAdmins, getProvidersConfig);
router.put('/providers/settings', studioAdmins, saveProvidersConfig);
router.get('/providers/health', getProvidersHealthStatus);
router.get('/providers/google/validate', studioAdmins, validateGoogleProvider);
router.get('/providers/google/diagnostics', studioAdmins, getGoogleDiagnostics);
router.post('/providers/google/test-generate', studioAdmins, testGoogleVideoGeneration);

export default router;
