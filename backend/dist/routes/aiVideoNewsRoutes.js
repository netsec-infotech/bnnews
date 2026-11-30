"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const auth_js_1 = require("../middleware/auth.js");
const upload_js_1 = require("../middleware/upload.js");
const aiVideoNewsController_js_1 = require("../controllers/aiVideoNewsController.js");
const router = (0, express_1.Router)();
// All AI Video News Studio endpoints require valid JWT authentication
router.use(auth_js_1.authenticate);
const studioEditors = (0, auth_js_1.requireRole)(client_1.Role.SUPER_ADMIN, client_1.Role.ADMIN, client_1.Role.EDITOR);
const studioAdmins = (0, auth_js_1.requireRole)(client_1.Role.SUPER_ADMIN, client_1.Role.ADMIN);
// Dashboard & News Selection
router.get('/dashboard', aiVideoNewsController_js_1.getStudioDashboard);
router.get('/news-sources', aiVideoNewsController_js_1.getNewsSourcesForStudio);
// Generation Pipeline
router.post('/generate-script', studioEditors, aiVideoNewsController_js_1.handleGenerateScript);
router.post('/generate-audio', studioEditors, aiVideoNewsController_js_1.handleGenerateAudio);
router.post('/generate-video', studioEditors, aiVideoNewsController_js_1.handleGenerateVideo);
// Background Jobs Queue
router.get('/jobs', aiVideoNewsController_js_1.getJobs);
router.post('/jobs', studioEditors, aiVideoNewsController_js_1.handleGenerateVideo);
router.get('/jobs/:id', aiVideoNewsController_js_1.getJobById);
router.post('/jobs/:id/retry', studioEditors, aiVideoNewsController_js_1.handleRetryJob);
router.post('/jobs/:id/cancel', studioEditors, aiVideoNewsController_js_1.handleCancelJob);
// Video Projects & Library
router.get('/videos', aiVideoNewsController_js_1.getProjects);
router.get('/videos/:id', aiVideoNewsController_js_1.getProjectById);
router.put('/videos/:id', studioEditors, aiVideoNewsController_js_1.updateProject);
router.delete('/videos/:id', studioAdmins, aiVideoNewsController_js_1.deleteProject);
router.post('/videos/:id/approve', studioEditors, aiVideoNewsController_js_1.approveProject);
router.post('/videos/:id/publish', studioEditors, aiVideoNewsController_js_1.publishProject);
router.post('/videos/:id/upload-media', studioEditors, upload_js_1.uploadMiddleware.single('file'), aiVideoNewsController_js_1.uploadManualMediaForProject);
router.get('/videos/:id/download/srt', aiVideoNewsController_js_1.downloadSubtitleSrt);
// Permanent AI Anchors (Anaya & Dhruv)
router.get('/anchors', aiVideoNewsController_js_1.getAnchors);
router.put('/anchors/:id', studioAdmins, aiVideoNewsController_js_1.updateAnchor);
// Voice Studio & Cloning
router.get('/voices', aiVideoNewsController_js_1.getVoices);
router.post('/voices/clone', studioEditors, upload_js_1.uploadMiddleware.single('sample'), aiVideoNewsController_js_1.handleCloneVoice);
router.post('/voices/test-standard', studioEditors, aiVideoNewsController_js_1.testStandardGujaratiVoice);
router.post('/voices/:id/test', studioEditors, aiVideoNewsController_js_1.handleTestVoice);
router.delete('/voices/:id', studioAdmins, aiVideoNewsController_js_1.handleDeleteVoice);
// AI Provider Settings & Health
router.get('/providers', studioAdmins, aiVideoNewsController_js_1.getProvidersConfig);
router.put('/providers/settings', studioAdmins, aiVideoNewsController_js_1.saveProvidersConfig);
router.get('/providers/health', aiVideoNewsController_js_1.getProvidersHealthStatus);
router.get('/providers/google/validate', studioAdmins, aiVideoNewsController_js_1.validateGoogleProvider);
router.get('/providers/google/diagnostics', studioAdmins, aiVideoNewsController_js_1.getGoogleDiagnostics);
router.post('/providers/google/test-generate', studioAdmins, aiVideoNewsController_js_1.testGoogleVideoGeneration);
exports.default = router;
