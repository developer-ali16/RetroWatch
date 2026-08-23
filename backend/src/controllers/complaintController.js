import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Get all restaurants (for dropdowns)
export const getRestaurants = async (req, res, next) => {
  try {
    const restaurants = await prisma.restaurant.findMany({
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });
    return res.json({ success: true, data: restaurants });
  } catch (error) {
    next(error);
  }
};

// Create a new restaurant profile (for claim/verification)
export const createRestaurant = async (req, res, next) => {
  try {
    const { name, address } = req.body;
    if (!name || !address) {
      return res.status(400).json({ success: false, error: 'Restaurant name and address are required' });
    }

    const restaurant = await prisma.restaurant.create({
      data: {
        name,
        address,
        owner_id: req.user.id, // Claimed by currently logged-in user
        verified: req.user.role === 'admin', // Auto-verify if created by admin
      },
    });

    return res.status(214).json({ success: true, data: restaurant });
  } catch (error) {
    next(error);
  }
};

// Admin verify restaurant
export const verifyRestaurant = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { verified } = req.body;

    const restaurant = await prisma.restaurant.update({
      where: { id },
      data: { verified: !!verified },
    });

    return res.json({ success: true, data: restaurant });
  } catch (error) {
    next(error);
  }
};

// Create a complaint (user only)
export const createComplaint = async (req, res, next) => {
  try {
    const { restaurant_id, category, description } = req.body;

    if (!restaurant_id || !category || !description) {
      return res.status(400).json({ success: false, error: 'Restaurant, category, and description are required' });
    }

    const validCategories = ['hygiene', 'food_quality', 'false_advertising', 'other'];
    if (!validCategories.includes(category)) {
      return res.status(400).json({ success: false, error: 'Invalid category' });
    }

    // Capture uploaded files from multer
    const evidence_urls = req.files ? req.files.map(file => `/uploads/${file.filename}`) : [];

    // Create complaint
    const complaint = await prisma.complaint.create({
      data: {
        user_id: req.user.id,
        restaurant_id,
        category,
        description,
        evidence_urls,
        status: 'submitted',
      },
    });

    // Log history: null -> submitted
    await prisma.complaintStatusHistory.create({
      data: {
        complaint_id: complaint.id,
        actor_id: req.user.id,
        from_status: null,
        to_status: 'submitted',
        notes: 'Complaint submitted by complainant.',
      },
    });

    return res.status(214).json({ success: true, data: complaint });
  } catch (error) {
    next(error);
  }
};

// Get list of complaints (filtered by role)
export const getComplaints = async (req, res, next) => {
  try {
    const { status, category, restaurant_id } = req.query;
    const { role, id: userId } = req.user;

    const whereClause = {};

    // Filter based on query parameters if provided
    if (status) whereClause.status = status;
    if (category) whereClause.category = category;
    if (restaurant_id) whereClause.restaurant_id = restaurant_id;

    let includeClause = {
      restaurant: true,
    };

    // Filter based on user role
    if (role === 'user') {
      whereClause.user_id = userId;
      includeClause.user = {
        select: { id: true, name: true, email: true },
      };
    } else if (role === 'restaurant') {
      whereClause.restaurant = { owner_id: userId };
      // Note: Anonymized - do NOT include user relation details
    } else if (role === 'admin') {
      includeClause.user = {
        select: { id: true, name: true, email: true },
      };
    }

    const complaints = await prisma.complaint.findMany({
      where: whereClause,
      include: includeClause,
      orderBy: { created_at: 'desc' },
    });

    return res.json({ success: true, data: complaints });
  } catch (error) {
    next(error);
  }
};

// Get complaint details (role checked, handles auto-transition to under_review)
export const getComplaintById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role, id: userId } = req.user;

    let complaint = await prisma.complaint.findUnique({
      where: { id },
      include: {
        restaurant: true,
        user: {
          select: { id: true, name: true, email: true },
        },
        responses: true,
        history: {
          include: {
            actor: {
              select: { id: true, name: true, role: true },
            },
          },
          orderBy: { created_at: 'asc' },
        },
      },
    });

    if (!complaint) {
      return res.status(404).json({ success: false, error: 'Complaint not found' });
    }

    // Role check access
    if (role === 'user' && complaint.user_id !== userId) {
      return res.status(403).json({ success: false, error: 'Access denied to this complaint' });
    }
    if (role === 'restaurant' && complaint.restaurant.owner_id !== userId) {
      return res.status(403).json({ success: false, error: 'Access denied to this complaint' });
    }

    // Auto-transition: submitted -> under_review when first viewed by restaurant owner
    if (role === 'restaurant' && complaint.status === 'submitted') {
      complaint = await prisma.$transaction(async (tx) => {
        const updated = await tx.complaint.update({
          where: { id },
          data: { status: 'under_review' },
        });

        await tx.complaintStatusHistory.create({
          data: {
            complaint_id: id,
            actor_id: userId,
            from_status: 'submitted',
            to_status: 'under_review',
            notes: 'Under review (First viewed by restaurant owner).',
          },
        });

        return tx.complaint.findUnique({
          where: { id },
          include: {
            restaurant: true,
            user: { select: { id: true, name: true, email: true } },
            responses: true,
            history: {
              include: { actor: { select: { id: true, name: true, role: true } } },
              orderBy: { created_at: 'asc' },
            },
          },
        });
      });
    }

    // Strip complainant identity if requested by restaurant (anonymity rule)
    if (role === 'restaurant') {
      complaint.user = null;
      complaint.user_id = 'anonymized';
    }

    return res.json({ success: true, data: complaint });
  } catch (error) {
    next(error);
  }
};

// Cancel complaint (user only, only if status = submitted)
export const cancelComplaint = async (req, res, next) => {
  try {
    const { id } = req.params;

    const complaint = await prisma.complaint.findUnique({
      where: { id },
    });

    if (!complaint) {
      return res.status(404).json({ success: false, error: 'Complaint not found' });
    }

    if (complaint.user_id !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Only the complainant can cancel this complaint' });
    }

    if (complaint.status !== 'submitted') {
      return res.status(400).json({ success: false, error: 'Complaints can only be cancelled while in "submitted" status' });
    }

    const updatedComplaint = await prisma.$transaction(async (tx) => {
      // 1. Transition submitted -> cancelled
      await tx.complaintStatusHistory.create({
        data: {
          complaint_id: id,
          actor_id: req.user.id,
          from_status: 'submitted',
          to_status: 'cancelled',
          notes: 'Complaint cancelled by complainant.',
        },
      });

      // 2. Transition cancelled -> closed
      await tx.complaintStatusHistory.create({
        data: {
          complaint_id: id,
          actor_id: req.user.id,
          from_status: 'cancelled',
          to_status: 'closed',
          notes: 'Complaint closed automatically upon cancellation.',
        },
      });

      // Update actual status to closed (final state)
      return tx.complaint.update({
        where: { id },
        data: { status: 'closed' },
      });
    });

    return res.json({ success: true, data: updatedComplaint });
  } catch (error) {
    next(error);
  }
};

// Respond to complaint (restaurant only)
export const respondToComplaint = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { response_text } = req.body;

    if (!response_text) {
      return res.status(400).json({ success: false, error: 'Response text is required' });
    }

    const complaint = await prisma.complaint.findUnique({
      where: { id },
      include: { restaurant: true },
    });

    if (!complaint) {
      return res.status(404).json({ success: false, error: 'Complaint not found' });
    }

    if (complaint.restaurant.owner_id !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Only the restaurant owner can respond' });
    }

    // Check if response already exists
    const existingResponse = await prisma.complaintResponse.findFirst({
      where: { complaint_id: id },
    });
    if (existingResponse) {
      return res.status(400).json({ success: false, error: 'You have already submitted a response for this complaint.' });
    }

    const evidence_urls = req.files ? req.files.map(file => `/uploads/${file.filename}`) : [];

    const result = await prisma.$transaction(async (tx) => {
      // Create response
      const response = await tx.complaintResponse.create({
        data: {
          complaint_id: id,
          restaurant_id: complaint.restaurant_id,
          response_text,
          evidence_urls,
        },
      });

      let currentStatus = complaint.status;
      // If status is submitted, auto-transition to under_review
      if (currentStatus === 'submitted') {
        await tx.complaint.update({
          where: { id },
          data: { status: 'under_review' },
        });

        await tx.complaintStatusHistory.create({
          data: {
            complaint_id: id,
            actor_id: req.user.id,
            from_status: 'submitted',
            to_status: 'under_review',
            notes: 'Under review (Response submitted by restaurant).',
          },
        });
        currentStatus = 'under_review';
      } else {
        // Just log that restaurant responded in the history
        await tx.complaintStatusHistory.create({
          data: {
            complaint_id: id,
            actor_id: req.user.id,
            from_status: currentStatus,
            to_status: currentStatus,
            notes: 'Restaurant owner submitted a response.',
          },
        });
      }

      return response;
    });

    return res.status(214).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

// Admin action on complaint (admin only, notes required)
export const adminAction = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, notes } = req.body; // action: dismissed, action_taken, cancelled

    if (!action || !notes) {
      return res.status(400).json({ success: false, error: 'Action and notes are required' });
    }

    const validActions = ['dismissed', 'action_taken', 'cancelled'];
    if (!validActions.includes(action)) {
      return res.status(400).json({ success: false, error: 'Invalid action' });
    }

    const complaint = await prisma.complaint.findUnique({
      where: { id },
    });

    if (!complaint) {
      return res.status(404).json({ success: false, error: 'Complaint not found' });
    }

    if (complaint.status === 'closed') {
      return res.status(400).json({ success: false, error: 'Cannot take action on a closed complaint' });
    }

    const updatedComplaint = await prisma.$transaction(async (tx) => {
      const fromStatus = complaint.status;

      // 1. Transition to resolution status (dismissed, action_taken, or cancelled)
      await tx.complaintStatusHistory.create({
        data: {
          complaint_id: id,
          actor_id: req.user.id,
          from_status: fromStatus,
          to_status: action,
          notes: notes,
        },
      });

      // 2. Transition automatically to closed
      await tx.complaintStatusHistory.create({
        data: {
          complaint_id: id,
          actor_id: req.user.id,
          from_status: action,
          to_status: 'closed',
          notes: 'Complaint closed automatically following inspector decision.',
        },
      });

      // Update actual database status to closed (final state)
      return tx.complaint.update({
        where: { id },
        data: { status: 'closed' },
      });
    });

    return res.json({ success: true, data: updatedComplaint });
  } catch (error) {
    next(error);
  }
};

// Admin retrieve restaurant history to spot repeat offenders
export const getRestaurantHistory = async (req, res, next) => {
  try {
    const { id } = req.params;

    const restaurant = await prisma.restaurant.findUnique({
      where: { id },
      include: {
        complaints: {
          include: {
            user: { select: { id: true, name: true, email: true } },
            history: { orderBy: { created_at: 'asc' } },
          },
          orderBy: { created_at: 'desc' },
        },
      },
    });

    if (!restaurant) {
      return res.status(404).json({ success: false, error: 'Restaurant not found' });
    }

    return res.json({ success: true, data: restaurant });
  } catch (error) {
    next(error);
  }
};
