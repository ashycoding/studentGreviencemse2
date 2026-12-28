const grievanceService = require('../services/grievanceService');
const { sendSuccess } = require('../utils/apiResponse');

const createGrievance = async (req, res) => {
  const grievance = await grievanceService.createGrievance(req.validated.body, req.user);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Grievance submitted successfully',
    data: grievance,
  });
};

const listGrievances = async (req, res) => {
  const { items, meta } = await grievanceService.listGrievances(req.validated.query, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Grievances retrieved successfully',
    data: items,
    meta,
  });
};

const getGrievanceById = async (req, res) => {
  const grievance = await grievanceService.getGrievanceById(req.validated.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Grievance retrieved successfully',
    data: grievance,
  });
};

const updateGrievance = async (req, res) => {
  const grievance = await grievanceService.updateGrievanceDetails(
    req.validated.params.id,
    req.validated.body,
    req.user
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Grievance updated successfully',
    data: grievance,
  });
};

const assignGrievance = async (req, res) => {
  const grievance = await grievanceService.assignGrievance(
    req.validated.params.id,
    req.validated.body,
    req.user
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Grievance assigned successfully',
    data: grievance,
  });
};

const updateStatus = async (req, res) => {
  const grievance = await grievanceService.updateGrievanceStatus(
    req.validated.params.id,
    req.validated.body,
    req.user
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Grievance status updated to "${grievance.status}"`,
    data: grievance,
  });
};

const updatePriority = async (req, res) => {
  const grievance = await grievanceService.updateGrievancePriority(
    req.validated.params.id,
    req.validated.body,
    req.user
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `Grievance priority updated to "${grievance.priority}"`,
    data: grievance,
  });
};

const reopenGrievance = async (req, res) => {
  const grievance = await grievanceService.reopenGrievance(
    req.validated.params.id,
    req.validated.body,
    req.user
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Grievance reopened successfully',
    data: grievance,
  });
};

const deleteGrievance = async (req, res) => {
  const deleted = await grievanceService.deleteGrievance(req.validated.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Grievance deleted successfully',
    data: deleted,
  });
};

const getComments = async (req, res) => {
  const comments = await grievanceService.getComments(req.validated.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Comments retrieved successfully',
    data: comments,
  });
};

const addComment = async (req, res) => {
  const comment = await grievanceService.addComment(
    req.validated.params.id,
    req.validated.body,
    req.user
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Comment added successfully',
    data: comment,
  });
};

module.exports = {
  createGrievance,
  listGrievances,
  getGrievanceById,
  updateGrievance,
  assignGrievance,
  updateStatus,
  updatePriority,
  reopenGrievance,
  deleteGrievance,
  getComments,
  addComment,
};
