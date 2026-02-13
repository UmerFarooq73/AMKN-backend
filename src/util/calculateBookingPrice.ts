import { Consultant } from '../models/consultant';
import { Customer } from '../models/customer';
import { SystemConfiguration } from '../models/systemConfiguration';

export async function calculateBookingPrice(
  customerId: number,
  consultationFee: number,
  platformFeeRate: number, // in percentage
  request: any,
): Promise<{
  consultationFee: number; // Combined fee (Consultation + Platform fee)
  consultantFee: number; // Original consultation fee (without platform fee)
  platformFee: number; // Platform fee
  discountApplied: boolean;
  discountAmount: number;
  vat: number;
  total: number;
  discountPercentage: string;
}> {
  consultationFee = consultationFee ? +consultationFee : 0;
  platformFeeRate = platformFeeRate ? +platformFeeRate : 0;

  // Fetch customer details
  const customer = await Customer.findByPk(customerId);
  if (!customer) throw new Error(request.i18n.customer_not_found);

  // Fetch configurations
  const vatConfig = await SystemConfiguration.findOne({ where: { configKey: 'vat_percentage' } });
  const discountConfig = await SystemConfiguration.findOne({ where: { configKey: 'welcome_discount_percentage' } });
  const maxDiscountConfig = await SystemConfiguration.findOne({ where: { configKey: 'welcome_discount_max' } });

  const vatRate = parseFloat(vatConfig?.value || '0') / 100;
  const discountRate = parseFloat(discountConfig?.value || '0') / 100;
  const maxDiscount = parseFloat(maxDiscountConfig?.value || '0');

  const platformFee = (consultationFee * platformFeeRate) / 100;

  const combinedFee = consultationFee + platformFee;

  let discountAmount = customer.isFirstBookingDiscountApplied ? 0 : discountRate * combinedFee;
  discountAmount = Math.min(discountAmount, maxDiscount);

  const priceAfterDiscount = Math.max(combinedFee - discountAmount, 0);
  const vat = priceAfterDiscount * vatRate;

  const total = priceAfterDiscount + vat;

  return {
    consultationFee: parseFloat(combinedFee.toFixed(2)),
    consultantFee: parseFloat(consultationFee.toFixed(2)),
    platformFee: parseFloat(platformFee.toFixed(2)),
    discountApplied: !customer.isFirstBookingDiscountApplied && discountAmount > 0,
    discountAmount: parseFloat(discountAmount.toFixed(2)),
    discountPercentage: !customer.isFirstBookingDiscountApplied ? `${discountRate * 100}%` : '0%',
    vat: parseFloat(vat.toFixed(2)),
    total: parseFloat(total.toFixed(2)),
  };
}
