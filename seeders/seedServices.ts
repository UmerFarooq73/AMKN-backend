import { Service } from '../src/models/service';
 
export async function seedServices(): Promise<void> {
  try {
    console.log('Starting the seeding of services...');
 
    // -- LEVEL 1 SERVICES --
    const level1Services = [
      {
        name: 'Finance',
        nameAr: 'التمويل',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FFinance.png?alt=media&token=142557f8-b561-46f2-a83e-19fcfa604ef4',
      },
      {
        name: 'Taxes',
        nameAr: 'الضرائب',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FTaxes.png?alt=media&token=03f24344-fa1a-47b7-89b5-50173f331afb',
      },
      {
        name: 'Technology',
        nameAr: 'التكنولوجيا',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FTechnology.png?alt=media&token=7aaec3ed-85f0-48bc-8225-331fc6a1d6e0',
      },
      {
        name: 'Human Resources',
        nameAr: 'الموارد البشرية',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FHuman%20Resources.png?alt=media&token=e71db116-2c93-4f1e-a711-d952271f4fa5',
      },
      {
        name: 'Entrepreneurship',
        nameAr: 'ريادة الأعمال',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FEntrepreneurship.png?alt=media&token=4fc8563d-714c-4445-832d-a0870df49fc7',
      },
      {
        name: 'Procurement',
        nameAr: 'المشتريات',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FProcurement.png?alt=media&token=c8d6281d-9379-461c-ad45-a4a51ec05b32',
      },
      {
        name: 'Insurance',
        nameAr: 'التأمين',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FInsurance.png?alt=media&token=de01138c-9d8b-41a9-bb9f-27fbaee18f24',
      },
      {
        name: 'Sales & Marketing',
        nameAr: 'المبيعات والتسويق',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FSales%20%26%20Marketing.png?alt=media&token=a711ab88-b3c0-4035-8004-9a3a6f2019c2',
      },
      {
        name: 'Strategy',
        nameAr: 'استراتيجية',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FEntrepreneurship.png?alt=media&token=4fc8563d-714c-4445-832d-a0870df49fc7',
      },
      {
        name: 'Pricing',
        nameAr: 'التسعير',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FPricing.png?alt=media&token=763b7ed4-1203-4b2b-bcce-e091adf58364',
      },
      {
        name: 'Supply Chain',
        nameAr: 'سلسلة التوريد',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FSupply%20Chain.png?alt=media&token=a7f46bb9-e6a9-471b-a383-b4ea6264eb34',
      },
      {
        name: 'Internal Audit',
        nameAr: 'التدقيق الداخلي',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FInternal%20Audit.png?alt=media&token=efdbbc85-cab6-4996-8529-eb09d71983ea',
      },
      {
        name: 'Research',
        nameAr: 'البحث',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FResearch.png?alt=media&token=5535a201-0e47-4da9-b4a9-2be4a252b639',
      },
      {
        name: 'Career Coaching',
        nameAr: 'توجيه مهني',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FCareer%20Coaching.png?alt=media&token=c30e049c-1c0a-4c6c-81cc-50519ee0221f',
      },
      {
        name: 'Sustainability',
        nameAr: 'الاستدامة',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FSustainability.png?alt=media&token=d7ede82c-51c2-4e8f-9bf4-2bf116afdbcb',
      },
      {
        name: 'Project Management',
        nameAr: 'إدارة المشاريع',
        level: 1,
        icon: 'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/industriesAndServices%2FProject%20Management.png?alt=media&token=35efb8f4-a7d0-44b1-aeff-74b7cd9c4af6',
      },
    ];
 
    console.log('Seeding Level 1 services...');
    // Insert / update Level 1 services
    const insertedLevel1Services = await Promise.all(
      level1Services.map(async (service) => {
        const existingService = await Service.findOne({
          where: { name: service.name },
        });
 
        if (!existingService) {
          // Create a new service
          return await Service.create(service);
        } else {
          // Update fields if needed (e.g., add icon/nameAr)
          const updateData: Partial<Service> = {};
          if (!existingService.icon && service.icon) {
            updateData.icon = service.icon;
          }
          if (!existingService.nameAr && service.nameAr) {
            updateData.nameAr = service.nameAr;
          }
          if (Object.keys(updateData).length > 0) {
            await existingService.update(updateData);
          }
          return existingService;
        }
      }),
    );
 
    console.log('Level 1 services seeded successfully.✅\n');
 
    // -- LEVEL 2 SERVICES --
    const level2Services = [
      // FINANCE
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Finance')?.serviceId,
      },

      // TAXES
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Taxes')?.serviceId,
      },
 
      // TECHNOLOGY
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Technology')?.serviceId,
      },
 
      // HUMAN RESOURCES
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Human Resources')?.serviceId,
      },
 
      // ENTREPRENEURSHIP
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Entrepreneurship')?.serviceId,
      },
 
      // PROCUREMENT
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Procurement')?.serviceId,
      },
 
      // INSURANCE
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Insurance')?.serviceId,
      },
  
      // SALES & MARKETING
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Sales & Marketing')?.serviceId,
      },
  
      // STRATEGY
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Strategy')?.serviceId,
      },
  
      // PRICING
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Pricing')?.serviceId,
      },
 
      // SUPPLY CHAIN
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Supply Chain')?.serviceId,
      },
 
      // INTERNAL AUDIT
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Internal Audit')?.serviceId,
      },
 
      // RESEARCH
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Research')?.serviceId,
      },
  
      // CAREER COACHING
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Career Coaching')?.serviceId,
      },
  
      // SUSTAINABILITY
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Sustainability')?.serviceId,
      },
 
      // PROJECT MANAGEMENT
      {
        name: 'General',
        nameAr: 'عام',
        level: 2,
        parentId: insertedLevel1Services.find((s) => s.name === 'Project Management')?.serviceId,
      },
    ];
 
    console.log('Seeding Level 2 services...');
    // Insert / update Level 2 services
        await Promise.all(
          level2Services.map(async (service) => {
            const existingService = await Service.findOne({
          where: { 
            name: service.name, 
            parentId: service.parentId,
          },
        });
        if (!existingService) {
          // Create a new service
          return await Service.create(service);
        } else {
          // If needed, update parentId or nameAr
          const updateData: Partial<Service> = {};
          if (existingService.parentId !== service.parentId) {
            updateData.parentId = service.parentId;
          }
          if (!existingService.nameAr && service.nameAr) {
            updateData.nameAr = service.nameAr;
          }
          if (Object.keys(updateData).length > 0) {
            await existingService.update(updateData);
          }
          return existingService;
        }
      }),
    );
 
    console.log('Level 2 services seeded successfully.✅\n');
    console.log('All services have been successfully seeded.✅');
  } catch (error) {
    console.error('Error seeding services:', error);
  }
}