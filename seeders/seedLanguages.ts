import { Language } from '../src/models/language';

export async function seedLanguages(): Promise<void> {
  try {
    console.log('Seeding languages for Arabic-speaking regions...');

    // Define a mix of high-level (international) and low-level (regional) languages
    const languages = [
      // High-Level Languages
      { title: 'Arabic' }, // Widely spoken in Arabic-speaking countries
      { title: 'English' }, // Often used as a second language in business, education
      { title: 'French' }, // Common in North African countries like Morocco, Tunisia, Algeria
      { title: 'Spanish' }, // Influences in some regions due to proximity to Spain
      { title: 'Turkish' }, // Used in parts of the Arab world due to historical influence
      { title: 'German' }, // Commonly taught as a foreign language in many countries

      // Low-Level / Regional Languages
      { title: 'Berber' }, // Indigenous language spoken in North Africa (Morocco, Algeria, etc.)
      { title: 'Somali' }, // Spoken in Somalia and parts of the Horn of Africa
      { title: 'Amharic' }, // Spoken in Ethiopia, which has historical ties with Arab countries
      { title: 'Tigrinya' }, // Spoken in Eritrea and parts of Ethiopia
      { title: 'Swahili' }, // Common in East Africa, including Zanzibar and coastal regions
      { title: 'Kurdish' }, // Spoken by Kurds in Iraq, Syria, and other regions
      { title: 'Persian' }, // Spoken in Iran but influences in nearby Gulf countries
      { title: 'Pashto' }, // Spoken in Afghanistan and Pakistan, with links to Arab migrants
      { title: 'Hausa' }, // Spoken in parts of West Africa (e.g., Niger, Nigeria) with ties to Arabic through trade
      { title: 'Juba Arabic' }, // Pidgin Arabic spoken in South Sudan
    ];

    // Insert languages while avoiding duplicates
    for (const language of languages) {
      const existingLanguage = await Language.findOne({ where: { title: language.title } });
      if (!existingLanguage) {
        await Language.create(language);
      }
    }

    console.log('Languages seeded successfully.✅');
  } catch (error) {
    console.error('Error seeding languages:', error);
  }
}
