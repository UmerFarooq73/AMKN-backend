// src/util/cronCompleteBookings.ts
import { Op } from 'sequelize';
import { sequelize } from '../config/db';
import { Booking } from '../models/booking';
import { Escrow } from '../models/escrow';

export async function processCompleteBookings() {
  try {
    const now = new Date();
    const releaseDate = new Date();

    // Add escrow delay
    releaseDate.setMinutes(releaseDate.getMinutes() + Number(process.env.ESCROW_RELEASE_DELAY_MINUTES || 0));
    releaseDate.setHours(releaseDate.getHours() + Number(process.env.ESCROW_RELEASE_DELAY_HOURS || 0));
    releaseDate.setDate(releaseDate.getDate() + Number(process.env.ESCROW_RELEASE_DELAY_DAYS || 0));

    // Start a single transaction
    await sequelize.transaction(async (t) => {
      // Fetch all "confirmed" bookings whose endTime is in the past
      const bookings = await Booking.findAll({
        where: {
          status: 'confirmed',
          endTime: {
            [Op.lte]: now,
          },
        },
        transaction: t,
      });

      if (!bookings || bookings.length === 0) {
        console.log('No bookings to complete at this time.');
        return;
      }

      // Update bookings to "completed"
      const updatePromises = bookings.map((booking) => booking.update({ status: 'completed' }, { transaction: t }));
      await Promise.all(updatePromises);

      // Create escrow entries for each completed booking
      const escrowPromises = bookings.map((booking) =>
        Escrow.create(
          {
            bookingId: booking.bookingId,
            onHold: true,
            reported: false,
            releaseDate,
          },
          { transaction: t },
        ),
      );
      await Promise.all(escrowPromises);
    });
  } catch (err) {
    console.error('Error processing bookings completion:', err);
    // No need to manually rollback; Sequelize handles it automatically on error
  }
}
