// src/routes/jobPosting.ts
import { Request, ResponseToolkit, ServerRoute } from '@hapi/hapi';
import Joi from 'joi';
import { JobPosting } from './../../../models/jobPosting';
import { User } from './../../../models/user';
import { Service } from './../../../models/service';

export const JobPostingRoutes: ServerRoute[] = [
  // Create a new job posting
  {
    method: 'POST',
    path: '',
    handler: async (req: Request, h: ResponseToolkit) => {
      try {
        const authUser = (req.auth?.credentials || req.auth) as any;

        if (!authUser || !authUser.userId) {
          return h.response({ message: 'Unauthorized: No user found' }).code(401);
        }

        // Only consullees can create jobs
        const isConsultee = authUser.role?.title === 'customer' ||
          (Array.isArray(authUser.scope) && authUser.scope.includes('customer'));

        if (!isConsultee) {
          return h.response({ message: 'Only consullees can create jobs' }).code(403);
        }

        const {
          serviceId,
          title,
          description,
          budgetMin,
          budgetMax,
          proposedStartTime, 
          proposedEndTime,
          requiredSkills,
          validUntil,
        } = req.payload as any;

        const job = await JobPosting.create({
          consulteeId: authUser.userId,
          serviceId: serviceId || null,
          title,
          description,
          budgetMin: budgetMin || null,
          budgetMax: budgetMax || null,
             proposedStartTime: new Date(proposedStartTime),
             proposedEndTime: new Date(proposedEndTime),
          requiredSkills: requiredSkills || null,
          status: 'open',
          validUntil: validUntil || null,
        });

        return h.response(job).code(201);
      } catch (err: any) {
        console.error('Error creating job:', err);
        return h.response({ message: 'Internal server error', error: err.message }).code(500);
      }
    },
    options: {
      auth: { strategies: ['jwt'], access: [{ scope: ['customer'] }] },
      validate: {
        payload: Joi.object({
          serviceId: Joi.number().optional(),
          title: Joi.string().max(255).required(),
          description: Joi.string().required(),
          budgetMin: Joi.number().positive().required(),
          budgetMax: Joi.number().positive().required(),
          proposedStartTime: Joi.date().iso().required(),
          proposedEndTime: Joi.date().iso().required(),
          requiredSkills: Joi.string().required().allow(null, ''),
          validUntil: Joi.date().optional().allow(null),
        }),
      },
    },
  },

  // List all jobs (consultee sees own jobs, consultants see open jobs)
  {
    method: 'GET',
    path: '',
    handler: async (req: Request, h: ResponseToolkit) => {
      try {
        const authUser = (req.auth?.credentials || req.auth) as any;
        const isConsultant = authUser.role?.title === 'consultant' ||
          (Array.isArray(authUser.scope) && authUser.scope.includes('consultant'));

        let where: any = {};
        if (isConsultant) {
          // Consultants see all open jobs
          where.status = 'open';
        } else {
          // Consultee sees own jobs
          where.consulteeId = authUser.userId;
        }

        const jobs = await JobPosting.findAll({
          where,
          include: [
            { model: User, as: 'consultee', attributes: ['userId', 'firstName', 'lastName', 'userName','email', 'image'] },
            { model: Service, as: 'service', attributes: ['serviceId', 'name'] },
          ],
          order: [['createdAt', 'DESC']],
        });

        return h.response(jobs).code(200);
      } catch (err: any) {
        console.error('Error fetching jobs:', err);
        return h.response({ message: 'Internal server error', error: err.message }).code(500);
      }
    },
    options: {
      auth: { strategies: ['jwt'], access: [{ scope: ['customer', 'consultant'] }] },
    },
  },

  // Get single job by ID
  {
    method: 'GET',
    path: '/{id}',
    handler: async (req: Request, h: ResponseToolkit) => {
      try {
        const authUser = (req.auth?.credentials || req.auth) as any;
        const job = await JobPosting.findByPk(req.params.id, {
          include: [
            { model: User, as: 'consultee', attributes: ['userId', 'firstName', 'lastName', 'userName','image','email'] },
            { model: Service, as: 'service', attributes: ['serviceId', 'name'] },
          ],
        });

        if (!job) return h.response({ message: 'Job not found' }).code(404);

        // Access control
        const isConsultant = authUser.role?.title === 'consultant' ||
          (Array.isArray(authUser.scope) && authUser.scope.includes('consultant'));
        const isConsultee = job.consulteeId === authUser.userId;

        if (!isConsultant && !isConsultee) {
          return h.response({ message: 'Unauthorized to view this job' }).code(403);
        }

        return h.response(job).code(200);
      } catch (err: any) {
        console.error('Error fetching job:', err);
        return h.response({ message: 'Internal server error', error: err.message }).code(500);
      }
    },
    options: {
      auth: { strategies: ['jwt'], access: [{ scope: ['customer', 'consultant'] }] },
      validate: { params: Joi.object({ id: Joi.number().required() }) },
    },
  },

  // Update a job (consultee only)
  {
    method: 'PATCH',
    path: '/{id}',
    handler: async (req: Request, h: ResponseToolkit) => {
      try {
        const authUser = (req.auth?.credentials || req.auth) as any;
        const job = await JobPosting.findByPk(req.params.id);

        if (!job) return h.response({ message: 'Job not found' }).code(404);
        if (job.consulteeId !== authUser.userId) {
          return h.response({ message: 'Unauthorized to update this job' }).code(403);
        }
        if (job.status !== 'open') {
          return h.response({ message: 'Cannot update job unless it is open' }).code(400);
        }

        const {
          title,
          description,
          budgetMin,
          budgetMax,
          proposedStartTime, 
          proposedEndTime,
          requiredSkills,
          validUntil,
        } = req.payload as any;

        if (title !== undefined) job.title = title;
        if (description !== undefined) job.description = description;
        if (budgetMin !== undefined) job.budgetMin = budgetMin;
        if (budgetMax !== undefined) job.budgetMax = budgetMax;
        if (proposedStartTime !== undefined) job.proposedStartTime = new Date(proposedStartTime);
        if (proposedEndTime !== undefined) job.proposedEndTime = new Date(proposedEndTime);
        if (requiredSkills !== undefined) job.requiredSkills = requiredSkills;
        if (validUntil !== undefined) job.validUntil = validUntil;

        await job.save();
        return h.response({ message: 'Job updated successfully', job }).code(200);
      } catch (err: any) {
        console.error('Error updating job:', err);
        return h.response({ message: 'Internal server error', error: err.message }).code(500);
      }
    },
    options: {
      auth: { strategies: ['jwt'], access: [{ scope: ['customer'] }] },
      validate: {
        params: Joi.object({ id: Joi.number().required() }),
        payload: Joi.object({
          title: Joi.string().max(255).optional(),
          description: Joi.string().optional(),
          budgetMin: Joi.number().positive().optional(),
          budgetMax: Joi.number().positive().optional(),
           proposedStartTime: Joi.date().iso().optional(),
           proposedEndTime: Joi.date().iso().optional(),
          requiredSkills: Joi.string().optional().allow(null, ''),
          validUntil: Joi.date().optional().allow(null),
        }),
      },
    },
  },

  // Cancel a job (consultee only)
  {
    method: 'PATCH',
    path: '/{id}/cancel',
    handler: async (req: Request, h: ResponseToolkit) => {
      try {
        const authUser = (req.auth?.credentials || req.auth) as any;
        const job = await JobPosting.findByPk(req.params.id);

        if (!job) return h.response({ message: 'Job not found' }).code(404);
        if (job.consulteeId !== authUser.userId) {
          return h.response({ message: 'Unauthorized to cancel this job' }).code(403);
        }
        if (job.status !== 'open') {
          return h.response({ message: 'Only open jobs can be cancelled' }).code(400);
        }

        job.status = 'cancelled';
        await job.save();

        return h.response({ message: 'Job cancelled successfully', job }).code(200);
      } catch (err: any) {
        console.error('Error cancelling job:', err);
        return h.response({ message: 'Internal server error', error: err.message }).code(500);
      }
    },
    options: {
      auth: { strategies: ['jwt'], access: [{ scope: ['customer'] }] },
      validate: { params: Joi.object({ id: Joi.number().required() }) },
    },
  },
];
