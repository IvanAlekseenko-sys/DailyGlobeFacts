import 'dotenv/config';
import { renderPhotoCarousel } from './src/modules/carousel/photo-renderer.js';
import * as fs from 'fs';
import * as path from 'path';

interface TopicSlides {
  topic: string;
  country: string;
  category: string;
  slides: any[];
}

const TOPICS: TopicSlides[] = [
  {
    topic: 'Lake Baikal',
    country: 'Russia',
    category: 'geography',
    slides: [
      { type: 'intro', text: "EARTH'S OLDEST LAKE", object: 'LAKE BAIKAL', photoQuery: 'Lake Baikal aerial cliff water' },
      { type: 'fact', text: 'Formed 25 million years ago, Baikal is the oldest and deepest lake on Earth, holding 20% of the world\'s unfrozen fresh water.', emphasis: '25 MILLION YEARS OLD', object: 'LAKE BAIKAL', photoQuery: 'Lake Baikal ancient clear water' },
      { type: 'fact', text: 'At 1,642 meters deep, it could swallow the Empire State Building twice — with room to spare.', emphasis: '1,642 METERS DEEP', object: 'LAKE BAIKAL', photoQuery: 'Lake Baikal deep blue water' },
      { type: 'fact', text: 'Over 2,500 species of plants and animals live here, two-thirds found nowhere else on the planet.', emphasis: '2,500 UNIQUE SPECIES', object: 'BAIKAL WILDLIFE', photoQuery: 'Baikal seal nerpa lake' },
      { type: 'fact', text: 'In winter the ice is so transparent you can see 40 meters below the surface.', emphasis: '40M TRANSPARENT ICE', object: 'BAIKAL ICE', photoQuery: 'Lake Baikal transparent ice winter' },
      { type: 'cta', text: 'Follow for more!' },
    ],
  },
  {
    topic: 'Sahara Desert',
    country: 'Multiple',
    category: 'geography',
    slides: [
      { type: 'intro', text: "THE SAND SEA", object: 'SAHARA DESERT', photoQuery: 'Sahara desert sand dunes aerial' },
      { type: 'fact', text: 'The Sahara covers 9.2 million km² — nearly the size of the entire United States.', emphasis: '9.2 MILLION KM²', object: 'SAHARA DESERT', photoQuery: 'Sahara desert vast sand dunes' },
      { type: 'fact', text: 'Temperatures can swing 50°C in a single day — scorching 58°C at noon, freezing below 0°C at night.', emphasis: '50°C DAILY SWING', object: 'SAHARA DESERT', photoQuery: 'Sahara desert heat haze sun' },
      { type: 'fact', text: 'Ancient rock art in the Tibesti Mountains shows hippos and crocodiles — the Sahara was once lush and green.', emphasis: 'ONCE A GREEN PARADISE', object: 'TIBESTI MOUNTAINS', photoQuery: 'Sahara rock art ancient paintings' },
      { type: 'fact', text: 'The Sahara produces enough dust to fertilize the Amazon rainforest across the Atlantic Ocean.', emphasis: 'FEEDS THE AMAZON', object: 'SAHARA DUST', photoQuery: 'Sahara dust storm sand wind' },
      { type: 'cta', text: 'Follow for more!' },
    ],
  },
  {
    topic: 'Iceland',
    country: 'Iceland',
    category: 'geography',
    slides: [
      { type: 'intro', text: "FIRE AND ICE", object: 'ICELAND', photoQuery: 'Iceland black sand beach landscape' },
      { type: 'fact', text: 'Iceland sits on the Mid-Atlantic Ridge where two tectonic plates drift apart at 2cm per year.', emphasis: '2CM PER YEAR APART', object: 'MID-ATLANTIC RIDGE', photoQuery: 'Iceland tectonic rift valley' },
      { type: 'fact', text: 'With 130 volcanoes and 30 active systems, Iceland erupts roughly every 4-5 years.', emphasis: '130 VOLCANOES', object: 'ICELAND VOLCANOES', photoQuery: 'Iceland volcano eruption lava' },
      { type: 'fact', text: 'Nearly 100% of Iceland\'s electricity comes from renewable geothermal and hydro sources.', emphasis: '100% RENEWABLE', object: 'ICELAND ENERGY', photoQuery: 'Iceland geothermal power plant steam' },
      { type: 'fact', text: 'The Northern Lights here are visible for 8 months a year, from September to April.', emphasis: '8 MONTHS OF AURORA', object: 'NORTHERN LIGHTS', photoQuery: 'Iceland aurora borealis northern lights' },
      { type: 'cta', text: 'Follow for more!' },
    ],
  },
  {
    topic: 'Mount Everest',
    country: 'Nepal',
    category: 'geography',
    slides: [
      { type: 'intro', text: "THE ROOF OF THE WORLD", object: 'MOUNT EVEREST', photoQuery: 'Mount Everest summit snow peak' },
      { type: 'fact', text: 'At 8,849 meters, Everest\'s summit is the highest point on Earth — and still growing 4mm per year.', emphasis: '8,849 METERS HIGH', object: 'MOUNT EVEREST', photoQuery: 'Mount Everest summit peak snow' },
      { type: 'fact', text: 'The jet stream hits the summit at 280 km/h, making the final climb feel like standing in a hurricane.', emphasis: '280 KM/H WINDS', object: 'EVEREST SUMMIT', photoQuery: 'Mount Everest summit clouds wind snow' },
      { type: 'fact', text: 'Above 8,000 meters is the "Death Zone" — human cells literally begin to die from oxygen deprivation.', emphasis: 'THE DEATH ZONE', object: 'DEATH ZONE', photoQuery: 'Mount Everest high altitude camp climbers' },
      { type: 'fact', text: 'Over 300 people have died on Everest, many bodies remain on the mountain as permanent markers.', emphasis: '300+ LIVES LOST', object: 'MOUNT EVEREST', photoQuery: 'Mount Everest base camp expedition' },
      { type: 'cta', text: 'Follow for more!' },
    ],
  },
  {
    topic: 'Great Barrier Reef',
    country: 'Australia',
    category: 'geography',
    slides: [
      { type: 'intro', text: "THE LIVING WALL", object: 'GREAT BARRIER REEF', photoQuery: 'Great Barrier Reef aerial turquoise ocean' },
      { type: 'fact', text: 'Stretching 2,300 km along Australia\'s coast, it\'s the largest living structure on Earth — visible from space.', emphasis: '2,300 KM LONG', object: 'GREAT BARRIER REEF', photoQuery: 'Great Barrier Reef aerial panorama' },
      { type: 'fact', text: 'The reef hosts 1,500 species of fish, 400 types of coral, and 30 species of whales and dolphins.', emphasis: '1,500 FISH SPECIES', object: 'REEF WILDLIFE', photoQuery: 'coral reef tropical fish underwater' },
      { type: 'fact', text: 'It generates $6.4 billion annually for Australia\'s economy through tourism and fishing.', emphasis: '$6.4B PER YEAR', object: 'GREAT BARRIER REEF', photoQuery: 'Great Barrier Reef boat tourism' },
      { type: 'fact', text: 'Rising ocean temperatures have caused 5 mass bleaching events since 2016, threatening the entire ecosystem.', emphasis: '5 BLEACHING EVENTS', object: 'CORAL BLEACHING', photoQuery: 'coral bleaching white dead reef' },
      { type: 'cta', text: 'Follow for more!' },
    ],
  },
];

async function main() {
  const baseDir = path.join(process.cwd(), 'preview-validation-v2');
  if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });

  for (const t of TOPICS) {
    console.log(`\n=== ${t.topic.toUpperCase()} ===`);
    const topicDir = path.join(baseDir, t.topic.toLowerCase().replace(/\s+/g, '-'));
    if (!fs.existsSync(topicDir)) fs.mkdirSync(topicDir, { recursive: true });

    const buffers = await renderPhotoCarousel(t.slides, t.category, t.topic);

    for (let i = 0; i < buffers.length; i++) {
      const slide = t.slides[i];
      const fileName = `slide_${i + 1}_${slide.type}.png`;
      fs.writeFileSync(path.join(topicDir, fileName), buffers[i]);
      const obj = ('object' in slide && slide.object) ? ` [${slide.object}]` : '';
      const hero = ('emphasis' in slide && slide.emphasis) ? ` — ${slide.emphasis}` : '';
      const pq = ('photoQuery' in slide && slide.photoQuery) ? ` 📷${slide.photoQuery}` : '';
      console.log(`  ${i + 1}/${t.slides.length} ${slide.type}${obj}${hero}${pq}`);
    }
  }

  console.log('\n=== DONE ===');
  console.log(`All carousels saved to ${baseDir}/`);
}

main().catch(console.error);
