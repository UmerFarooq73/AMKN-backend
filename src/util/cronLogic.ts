// src/util/cronLogic.ts
import { Op, Sequelize } from 'sequelize';
import { Booking } from '../models/booking';
import { Consultant } from '../models/consultant';
import { Escrow } from '../models/escrow';
import { WalletTransaction } from '../models/walletTransaction';
import moment from 'moment';
import { sequelize } from '../config/db';

export async function processEscrowEntries() {
  try {
    const now = new Date();
    const cutoffDate = new Date();

    const escrows = await Escrow.findAll({
      where: {
        onHold: true,
        reported: false,
        releaseDate: {
          [Op.lte]: cutoffDate,
        },
      },
      include: [
        {
          model: Booking,
          as: 'booking',
          include: [
            {
              model: Consultant,
              as: 'consultant',
            },
          ],
        },
      ],
    });

    console.log('[Escrow] Found escrows:', escrows.length);

    if (!escrows || escrows.length === 0) {
      console.log('No escrows found for processing.');
      return;
    }

    for (const escrow of escrows) {
      const { booking, bookingId } = escrow as any;

      if (!booking || !booking.consultant) {
        console.error(`Invalid association for escrow ID: ${escrow.escrowId}`);
        continue;
      }

      if (escrow.reported) {
        console.log(`Escrow ID ${escrow.escrowId} is reported. Skipping...`);
        continue;
      }

      // Use a transaction for each escrow processing to ensure atomicity
      await sequelize.transaction(async (t) => {
        // 1. Create a WalletTransaction
        await WalletTransaction.create(
          {
            action: 'credit',
            consultantId: booking.consultantId,
            bookingId,
            amount: booking.consultantFee,
            comment: 'Fee released from escrow',
            status: 'completed',
          },
          { transaction: t },
        );

        // 2. Update consultant's wallet
        await Consultant.update(
          {
            walletAmount: Sequelize.literal(`CAST(wallet_amount AS DECIMAL) + ${Number(booking.consultantFee)}`),
          },
          { where: { consultantId: booking.consultantId }, transaction: t },
        );

        // 3. Update escrow status
        await Escrow.update({ onHold: false }, { where: { escrowId: escrow.escrowId }, transaction: t });
      });
    }

    console.log('Processed escrow entries successfully.');
  } catch (err) {
    console.error('Error processing escrow entries:', err);
  }
}
