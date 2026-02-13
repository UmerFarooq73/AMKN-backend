import { SystemConfiguration } from '../src/models/systemConfiguration';

export async function seedSystemConfigurations(): Promise<void> {
  try {
    const configurations = [
      {
        configKey: 'vat_percentage',
        value: '15',
      },
      {
        configKey: 'welcome_discount_percentage',
        value: '30',
      },
      {
        configKey: 'welcome_discount_max',
        value: '100',
      },
      {
        configKey: 'reporting_threshold_hours',
        value: '1',
      },
      {
        configKey: 'cancelation_threshold_hours',
        value: '1',
      },
      {
        configKey: 'reschedule_threshold_hours',
        value: '1',
      },
      // small latters
      {
        configKey: 'moyasar_public_key',
        value: 'pk_test_scCg5foAHSJAbnqsj2422ZY2AcTDUUneuKpo2b4s',
      },
      {
        configKey: 'agora_app_id',
        value: '5a4025540b774a3bb36eddca7c8a1a2a',
      },
      {
        configKey: 'agora_app_key',
        value: '611292404#1488368',
      },
    ];

    for (const config of configurations) {
      const existingConfig = await SystemConfiguration.findOne({ where: { configKey: config.configKey } });
      if (!existingConfig) {
        await SystemConfiguration.create(config);
      }
    }

    console.log('System configurations have been seeded successfully.✨');
  } catch (error) {
    console.error('Error seeding system configurations:', error);
  }
}
