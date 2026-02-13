import { ConsultantBid } from './../../../models/consultantBid';
import { JobPosting } from './../../../models/jobPosting';
import { Consultant } from './../../../models/consultant';
import { User } from './../../../models/user';
import { Service } from './../../../models/service';
import { Booking } from './../../../models/booking';
import { Request, ResponseToolkit, ServerRoute } from '@hapi/hapi';
import Joi from 'joi';
import { Op } from 'sequelize';


export const ConsultantBidRoutes: ServerRoute[] = [
  {
    method: 'POST',
    path: '',
    handler: async (req: Request, h: ResponseToolkit) => {
      try {
        const { jobId, proposedFee, coverLetter, proposedStartTime, proposedEndTime } = req.payload as any;
        
        const authUser = (req.auth?.credentials || req.auth) as any;
        
        if (!authUser || !authUser.userId) {
          return h.response({ message: 'Unauthorized: No user found' }).code(401);
        }

        // Verify user is a consultant
        const isConsultant = 
          authUser.role?.title === 'consultant' || 
          (Array.isArray(authUser.scope) && authUser.scope.includes('consultant'));

        if (!isConsultant) {
          return h.response({ message: 'Only consultants can submit bids' }).code(403);
        }

        // Find consultant record
        const consultant = await Consultant.findOne({ 
          where: { userId: authUser.userId } 
        });

        if (!consultant) {
          return h.response({ message: 'Consultant profile not found' }).code(404);
        }

        // Verify job posting exists and is open
        const jobPosting = await JobPosting.findByPk(jobId);
        if (!jobPosting) {
          return h.response({ message: 'Job posting not found' }).code(404);
        }

        if (jobPosting.status !== 'open') {
          return h.response({ message: 'This job is no longer accepting bids' }).code(400);
        }

        // Check if consultant already bid on this job
        const existingBid = await ConsultantBid.findOne({
          where: { 
            jobId, 
            consultantId: consultant.consultantId,
            status: { [Op.in]: ['submitted', 'accepted'] }
          }
        });

        if (existingBid) {
          return h.response({ message: 'You have already submitted a bid for this job' }).code(400);
        }

        // Create the bid
        const bid = await ConsultantBid.create({
          jobId,
          consultantId: consultant.consultantId,
          proposedFee,
          coverLetter: coverLetter || null,
          proposedStartTime: proposedStartTime ? new Date(proposedStartTime) : undefined,
          proposedEndTime: proposedEndTime ? new Date(proposedEndTime) : undefined,
          status: 'submitted',
        });

        return h.response(bid).code(201);
      } catch (err: any) {
        console.error('Error creating bid:', err);
        return h.response({ message: 'Internal server error', error: err.message }).code(500);
      }
    },
    options: {
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['consultant'] }],
      },
      validate: {
        payload: Joi.object({
          jobId: Joi.number().required(),
          proposedFee: Joi.number().positive().required(),
          coverLetter: Joi.string().optional().allow(null, ''),
          proposedStartTime: Joi.date().iso().required(),
          proposedEndTime: Joi.date().iso().required(), 
        }),
      },
    },
  },

  // GET all bids - filtered by role
  {
    method: 'GET',
    path: '',
    handler: async (req: Request, h: ResponseToolkit) => {
      try {
        const authUser = (req.auth?.credentials || req.auth) as any;
        const where: any = {};

        const isConsultant = 
          authUser.role?.title === 'consultant' || 
          (Array.isArray(authUser.scope) && authUser.scope.includes('consultant'));

        if (isConsultant) {
          // Show consultant's own bids
          const consultant = await Consultant.findOne({ 
            where: { userId: authUser.userId } 
          });
          if (consultant) {
            where.consultantId = consultant.consultantId;
          }
        } else {
          // For consultee, show bids on their job postings
          const jobPostings = await JobPosting.findAll({
            where: { consulteeId: authUser.userId },
            attributes: ['jobId']
          });
          const jobIds = jobPostings.map(jp => jp.jobId);
          where.jobId = jobIds;
        }

        const bids = await ConsultantBid.findAll({
          where,
          include: [
            { 
              model: Consultant, 
              as: 'consultant',
              include: [{ model: User, as: 'user', attributes: ['userId', 'firstName', 'lastName', 'userName'] }]
            },
            { 
              model: JobPosting, 
              as: 'jobPosting',
              include: [
                { model: User, as: 'consultee', attributes: ['userId', 'firstName', 'lastName', 'userName'] },
                { model: Service, as: 'service' }
              ]
            },
          ],
          order: [['createdAt', 'DESC']],
        });

        return h.response(bids).code(200);
      } catch (err: any) {
        console.error('Error fetching bids:', err);
        return h.response({ message: 'Internal server error', error: err.message }).code(500);
      }
    },
    options: {
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['consultant', 'customer'] }],
      },
    },
  },

  // GET single bid by ID
  {
    method: 'GET',
    path: '/{id}',
    handler: async (req: Request, h: ResponseToolkit) => {
      try {
        const authUser = (req.auth?.credentials || req.auth) as any;
        
        const bid = await ConsultantBid.findByPk(req.params.id, {
          include: [
            { 
              model: Consultant, 
              as: 'consultant',
              include: [{ model: User, as: 'user', attributes: ['userId', 'firstName', 'lastName', 'userName'] }]
            },
            { 
              model: JobPosting, 
              as: 'jobPosting',
              include: [
                { model: User, as: 'consultee', attributes: ['userId', 'firstName', 'lastName', 'userName'] },
                { model: Service, as: 'service' }
              ]
            },
          ],
        });

        if (!bid) {
          return h.response({ message: 'Bid not found' }).code(404);
        }

        // Verify user is either the consultant who bid or the consultee who owns the job
        const consultant = await Consultant.findOne({ 
          where: { userId: authUser.userId } 
        });
        
        const isConsultant = consultant && bid.consultantId === consultant.consultantId;
        const isConsultee = bid.jobPosting?.consulteeId === authUser.userId;

        if (!isConsultant && !isConsultee) {
          return h.response({ message: 'Unauthorized to view this bid' }).code(403);
        }

        return h.response(bid).code(200);
      } catch (err: any) {
        console.error('Error fetching bid:', err);
        return h.response({ message: 'Internal server error', error: err.message }).code(500);
      }
    },
    options: {
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['consultant', 'customer'] }],
      },
      validate: {
        params: Joi.object({ id: Joi.number().required() }),
      },
    },
  },

  // CONSULTEE accepts/rejects a bid
 {
  method: 'PATCH',
  path: '/{id}/response',
  handler: async (req: Request, h: ResponseToolkit) => {
    try {
      const bidId = req.params.id;
      const { action } = req.payload as any; // 'accept' or 'reject'
      const authUser = (req.auth?.credentials || req.auth) as any;

      // Fetch bid with all necessary relations
      const bid = await ConsultantBid.findByPk(bidId, {
        include: [
          {
            model: Consultant,
            as: 'consultant',
            include: [
              {
                model: User,
                as: 'user',
                attributes: ['userId', 'firstName', 'lastName', 'userName'],
              },
            ],
          },
          {
            model: JobPosting,
            as: 'jobPosting',
            include: [
              { model: User, as: 'consultee', attributes: ['userId', 'firstName', 'lastName', 'userName'] },
              { model: Service, as: 'service', attributes: ['name'] },
            ],
          },
        ],
      });

      if (!bid) {
        return h.response({ message: 'Bid not found' }).code(404);
      }

      const jobPosting = bid.jobPosting;
      if (!jobPosting) {
        return h.response({ message: 'Associated job posting not found' }).code(404);
      }

      // Verify the authenticated user is the consultee who owns the job
      if (jobPosting.consulteeId !== authUser.userId) {
        return h.response({ message: 'You are not authorized to respond to this bid' }).code(403);
      }

      // Check if bid is still pending
      if (bid.status !== 'submitted') {
        return h.response({ message: `Bid is already ${bid.status}` }).code(400);
      }

      // Check if job is still open
      if (jobPosting.status !== 'open') {
        return h.response({ message: 'This job is no longer open for bidding' }).code(400);
      }

      // Handle rejection
      if (action === 'reject') {
        bid.status = 'rejected';
        await bid.save();
        return h.response({ 
          message: 'Bid rejected successfully', 
          bid 
        }).code(200);
      }

      // Handle acceptance
      if (action === 'accept') {
        // Mark bid as accepted
        bid.status = 'accepted';
        await bid.save();

        // Update job posting status and link selected bid
        jobPosting.status = 'in_progress';
        jobPosting.selectedBidId = bid.bidId;
        await jobPosting.save();

        // Reject all other pending bids for this job
        await ConsultantBid.update(
          { status: 'rejected' },
          { 
            where: { 
              jobId: jobPosting.jobId,
              bidId: { [Op.ne]: bid.bidId },
              status: 'submitted'
            } 
          }
        );

        const startTime = bid.proposedStartTime || new Date();
        const endTime = bid.proposedEndTime || new Date(startTime.getTime());
        const proposedFee = Number(bid.proposedFee);

        // Determine booking status based on start time
        const now = new Date();
        const bookingStartTime = new Date(startTime);
        let bookingStatus: string;

        if (bookingStartTime <= now) {
          // If start time is now or in the past
          bookingStatus = 'ongoing';
        } else {
          // If start time is in the future
          bookingStatus = 'confirmed';
        }

        // Create Booking
        const booking = await Booking.create({
          incrementId: `BKG-${Date.now()}`,
          status: bookingStatus, // ✅ Dynamic status based on start time
          customerId: jobPosting.consulteeId,
          consultantId: bid.consultantId,
          consultantFee: proposedFee,
          vat: 0,
          grandTotal: proposedFee,
          bidId: bid.bidId,
          jobId: jobPosting.jobId,
          startTime,
          endTime,
          totalPaid: 0,
          totalRefunded: 0,
          isVideo: false,
          consultantName: `${bid.consultant?.user?.firstName || ''} ${bid.consultant?.user?.lastName || ''}`.trim(),
          customerName: `${jobPosting.consultee?.firstName || ''} ${jobPosting.consultee?.lastName || ''}`.trim(),
          customerUserName: jobPosting.consultee?.userName || '',
          consultantUserName: bid.consultant?.user?.userName || '',
          notes: jobPosting.description || '',
          industryName: jobPosting.service?.name || '',
          platformFee: 0,
          customerUserId: jobPosting.consulteeId,
          consultantUserId: bid.consultant?.userId,
          isRescheduled: false,
          discountAmount: 0,
          createdAt: startTime,
        });

        return h.response({ 
          message: `Bid accepted and booking ${bookingStatus === 'ongoing' ? 'started' : 'confirmed'}`, 
          bid, 
          jobPosting,
          booking 
        }).code(200);
      }

      return h.response({ message: 'Invalid action. Use "accept" or "reject"' }).code(400);
    } catch (err: any) {
      console.error('Error responding to bid:', err);
      return h.response({ message: 'Internal server error', error: err.message }).code(500);
    }
  },
  options: {
    auth: {
      strategies: ['jwt'],
      access: [{ scope: ['customer'] }],
    },
    validate: {
      params: Joi.object({ id: Joi.number().required() }),
      payload: Joi.object({
        action: Joi.string().valid('accept', 'reject').required(),
      }),
    },
  },
},

  // UPDATE bid - consultant can withdraw their bid
  {
    method: 'PATCH',
    path: '/{id}',
    handler: async (req: Request, h: ResponseToolkit) => {
      try {
        const authUser = (req.auth?.credentials || req.auth) as any;
        const { proposedFee, coverLetter, status } = req.payload as any;

        const bid = await ConsultantBid.findByPk(req.params.id, {
          include: [{ model: JobPosting, as: 'jobPosting' }]
        });
        
        if (!bid) {
          return h.response({ message: 'Bid not found' }).code(404);
        }

        // Verify user is the consultant who created the bid
        const consultant = await Consultant.findOne({ 
          where: { userId: authUser.userId } 
        });

        if (!consultant || bid.consultantId !== consultant.consultantId) {
          return h.response({ message: 'Unauthorized to modify this bid' }).code(403);
        }

        // Prevent modifying accepted bids
        if (bid.status === 'accepted') {
          return h.response({ message: 'Cannot modify an accepted bid' }).code(400);
        }

        // Allow updates only if bid is still pending and job is open
        if (bid.status !== 'submitted') {
          return h.response({ message: 'Can only modify pending bids' }).code(400);
        }

        if (bid.jobPosting?.status !== 'open') {
          return h.response({ message: 'Cannot modify bid - job is no longer open' }).code(400);
        }

        // Update allowed fields
        if (proposedFee !== undefined) bid.proposedFee = proposedFee;
        if (coverLetter !== undefined) bid.coverLetter = coverLetter;
        if (status === 'withdrawn') bid.status = 'withdrawn';

        await bid.save();

        return h.response({ 
          message: status === 'withdrawn' ? 'Bid withdrawn successfully' : 'Bid updated successfully',
          bid 
        }).code(200);
      } catch (err: any) {
        console.error('Error updating bid:', err);
        return h.response({ message: 'Internal server error', error: err.message }).code(500);
      }
    },
    options: {
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['consultant'] }],
      },
      validate: {
        params: Joi.object({ id: Joi.number().required() }),
        payload: Joi.object({
          proposedFee: Joi.number().positive().optional(),
          coverLetter: Joi.string().optional().allow(null, ''),
          status: Joi.string().valid('withdrawn').optional(),
        }),
      },
    },
  },

  // DELETE bid
  {
    method: 'DELETE',
    path: '/{id}',
    handler: async (req: Request, h: ResponseToolkit) => {
      try {
        const authUser = (req.auth?.credentials || req.auth) as any;
        
        const bid = await ConsultantBid.findByPk(req.params.id);
        if (!bid) {
          return h.response({ message: 'Bid not found' }).code(404);
        }

        // Verify user is the consultant who created the bid
        const consultant = await Consultant.findOne({ 
          where: { userId: authUser.userId } 
        });

        if (!consultant || bid.consultantId !== consultant.consultantId) {
          return h.response({ message: 'Unauthorized to delete this bid' }).code(403);
        }

        // Prevent deleting accepted bids
        if (bid.status === 'accepted') {
          return h.response({ message: 'Cannot delete an accepted bid' }).code(400);
        }

        await bid.destroy();
        return h.response({ message: 'Bid deleted successfully' }).code(200);
      } catch (err: any) {
        console.error('Error deleting bid:', err);
        return h.response({ message: 'Internal server error', error: err.message }).code(500);
      }
    },
    options: {
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['consultant'] }],
      },
      validate: {
        params: Joi.object({ id: Joi.number().required() }),
      },
    },
  },
];