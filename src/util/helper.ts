import moment from 'moment-timezone';
import { SystemConfiguration } from '../models/systemConfiguration';

export function convertToSaudiTime(date: Date, userFriendly = false) {
  const options = {
    timeZone: 'Asia/Riyadh',
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  } as const;
  if (userFriendly) {
    return moment(date).tz('Asia/Riyadh').format('lll');
  }
  return new Intl.DateTimeFormat('en-US', options).format(date);
}

export async function getAgoraAppId() {
  const escrowConfigs = await SystemConfiguration.findAll({
    where: {
      configKey: ['agora_app_id'],
    },
  });

  const getConfigValue = (key: string) => {
    const config = escrowConfigs.find((c) => c.configKey === key);
    return config ? config.value : '';
  };

  return getConfigValue('agora_app_id');
}
