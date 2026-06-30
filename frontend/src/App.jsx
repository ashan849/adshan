import { useState, useRef, useEffect } from 'react';
import Login from './Login';
import { loadUser, logoutUser } from './auth';
import authBackground from '../AuthBackground.png';
import loginFooter from '../loggingfooter.png';
import headerBackground from '../header.png';
import headerBackground2 from '../header2.png';
import headerBackground3 from '../header3.png';
import headerBackground4 from '../header4.png';

const headerSlides = [headerBackground, headerBackground2, headerBackground3, headerBackground4];

const API_URL = import.meta.env.VITE_API_URL || '';
const QUESTION_LIMIT = 20;

// -----------------------------------------------------------------------------
// Resilient fetch with exponential back-off
// -----------------------------------------------------------------------------
const fetchWithRetry = async (url, options = {}, retries = 3, backoff = 1000) => {
  try {
    const res = await fetch(url, options);
    if (!res.ok && retries > 0) {
      await new Promise(r => setTimeout(r, backoff));
      return fetchWithRetry(url, options, retries - 1, backoff * 2);
    }
    return res;
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    if (retries > 0) {
      await new Promise(r => setTimeout(r, backoff));
      return fetchWithRetry(url, options, retries - 1, backoff * 2);
    }
    throw err;
  }
};

// -----------------------------------------------------------------------------
// Markdown renderer (reused from original App.js)
// -----------------------------------------------------------------------------
const formatInlineStyles = (text) => {
  const parts = [];
  let lastIndex = 0;
  const boldRegex = /(\*\*|__)(.*?)\1/g;
  let match;
  while ((match = boldRegex.exec(text)) !== null) {
    if (match.index > lastIndex) parts.push(text.substring(lastIndex, match.index));
    parts.push(<strong key={match.index}>{match[2]}</strong>);
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) parts.push(text.substring(lastIndex));
  return parts.length > 0 ? parts : text;
};

const renderLine = (line, key, isDark) => {
  const t = line.trim();
  const textColor = isDark ? '#e5e7eb' : '#374151';
  const headColor = isDark ? '#f3f4f6' : '#111827';

  if (t.startsWith('\u2022 ') || t.startsWith('- ') || t.startsWith('* ')) {
    const content = t.substring(2).trim();
    return (
      <div key={key} style={{ display:'flex', marginBottom:'6px', alignItems:'flex-start', color:textColor }}>
        <span style={{ marginRight:'8px', fontWeight:'900', flexShrink:0, fontSize:'18px', color:headColor }}>{'\u2022'}</span>
        <span style={{ flex:1 }}>{formatInlineStyles(content)}</span>
      </div>
    );
  }
  if (/^\d+\./.test(t)) {
    const m = t.match(/^(\d+\.)\s*(.+)$/);
    if (m) return (
      <div key={key} style={{ display:'flex', marginBottom:'8px', marginLeft:'16px', alignItems:'flex-start', color:textColor }}>
        <span style={{ marginRight:'8px', fontWeight:'500', flexShrink:0 }}>{m[1]}</span>
        <span style={{ flex:1 }}>{formatInlineStyles(m[2])}</span>
      </div>
    );
  }
  if (t.startsWith('###')) return <h4 key={key} style={{ fontSize:'17px', fontWeight:'600', margin:'12px 0 8px', color:headColor }}>{t.substring(3).trim()}</h4>;
  if (t.startsWith('##'))  return <h3 key={key} style={{ fontSize:'18px', fontWeight:'600', margin:'16px 0 8px', color:headColor }}>{t.substring(2).trim()}</h3>;
  if (t.startsWith('#'))   return <h2 key={key} style={{ fontSize:'21px', fontWeight:'700', margin:'18px 0 12px', color:headColor }}>{t.substring(1).trim()}</h2>;
  return <p key={key} style={{ marginBottom:'10px', lineHeight:'1.5', color:textColor }}>{formatInlineStyles(t)}</p>;
};

const isMarkdownTableSeparator = (line) => {
  const t = line.trim();
  return /\|/.test(t) && /^[:|\-\s]+$/.test(t.replace(/\|/g, ''));
};

const parseTableRow = (line) => line
  .trim()
  .replace(/^\|/, '')
  .replace(/\|$/, '')
  .split('|')
  .map(cell => cell.trim());

const renderFormattedText = (text, isDark = false) => {
  const lines = text.split('\n');
  const elements = [];
  let idx = 0;

  while (idx < lines.length) {
    const line = lines[idx];
    const nextLine = lines[idx + 1];

    if (line.trim() && nextLine && line.includes('|') && isMarkdownTableSeparator(nextLine)) {
      const header = parseTableRow(line);
      const rows = [];
      idx += 2;

      while (idx < lines.length && lines[idx].trim() && lines[idx].includes('|')) {
        rows.push(parseTableRow(lines[idx]));
        idx += 1;
      }

      elements.push(
        <div key={`table-${idx}`} style={{ width:'100%', overflowX:'auto', margin:'12px 0 16px' }}>
          <table style={{
            width:'100%',
            borderCollapse:'collapse',
            minWidth:'420px',
            backgroundColor: isDark ? '#0f172a' : '#ffffff',
            border:`1px solid ${isDark ? '#334155' : '#cbd5e1'}`,
            borderRadius:'10px',
            overflow:'hidden',
          }}>
            <thead>
              <tr>
                {header.map((cell, cellIdx) => (
                  <th key={cellIdx} style={{
                    textAlign:'left',
                    padding:'10px 12px',
                    fontSize:'13px',
                    fontWeight:'700',
                    color: isDark ? '#f8fafc' : '#0f172a',
                    backgroundColor: isDark ? '#1e293b' : '#e2e8f0',
                    borderBottom:`1px solid ${isDark ? '#334155' : '#cbd5e1'}`,
                  }}>
                    {formatInlineStyles(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIdx) => (
                <tr key={rowIdx}>
                  {header.map((_, cellIdx) => (
                    <td key={cellIdx} style={{
                      padding:'10px 12px',
                      fontSize:'13px',
                      lineHeight:'1.5',
                      color: isDark ? '#e5e7eb' : '#334155',
                      backgroundColor: rowIdx % 2 === 0
                        ? (isDark ? '#111827' : '#f8fafc')
                        : (isDark ? '#0f172a' : '#ffffff'),
                      borderBottom:`1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                      verticalAlign:'top',
                    }}>
                      {formatInlineStyles(row[cellIdx] || '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (line.trim()) {
      elements.push(renderLine(line, idx, isDark));
    } else if (idx > 0 && lines[idx - 1].trim()) {
      elements.push(<div key={idx} style={{ height:'8px' }} />);
    }
    idx += 1;
  }

  return elements;
};

// -----------------------------------------------------------------------------
// Brand colours
// -----------------------------------------------------------------------------
const C = {
  primary:  '#1a759f',
  deepBlue: '#184e77',
  darkBg:   '#0a2342',
  lightBg:  '#f0f9ff',
  uiGreen:  '#3fa57f',
  uiGreenDark: '#2f8f6d',
};

const escapeExportHtml = (value = '') => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const formatExportInline = (value = '') => escapeExportHtml(value)
  .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
  .replace(/__(.*?)__/g, '<strong>$1</strong>');

const renderExportMarkdown = (text = '') => {
  const lines = String(text || '').split('\n');
  const html = [];
  let idx = 0;

  while (idx < lines.length) {
    const line = lines[idx];
    const trimmed = line.trim();
    const nextLine = lines[idx + 1];

    if (trimmed && nextLine && line.includes('|') && isMarkdownTableSeparator(nextLine)) {
      const header = parseTableRow(line);
      const rows = [];
      idx += 2;

      while (idx < lines.length && lines[idx].trim() && lines[idx].includes('|')) {
        rows.push(parseTableRow(lines[idx]));
        idx += 1;
      }

      html.push(`
        <table class="mw-export-table">
          <thead>
            <tr>${header.map(cell => `<th>${formatExportInline(cell)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${rows.map(row => `
              <tr>${header.map((_, cellIdx) => `<td>${formatExportInline(row[cellIdx] || '')}</td>`).join('')}</tr>
            `).join('')}
          </tbody>
        </table>
      `);
      continue;
    }

    if (!trimmed) {
      idx += 1;
      continue;
    }

    if (trimmed.startsWith('###')) {
      html.push(`<h4>${formatExportInline(trimmed.substring(3).trim())}</h4>`);
    } else if (trimmed.startsWith('##')) {
      html.push(`<h3>${formatExportInline(trimmed.substring(2).trim())}</h3>`);
    } else if (trimmed.startsWith('#')) {
      html.push(`<h2>${formatExportInline(trimmed.substring(1).trim())}</h2>`);
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('\u2022 ')) {
      html.push(`<div class="mw-export-bullet"><span>&bull;</span><p>${formatExportInline(trimmed.substring(2).trim())}</p></div>`);
    } else {
      html.push(`<p class="mw-export-paragraph">${formatExportInline(trimmed)}</p>`);
    }

    idx += 1;
  }

  return html.join('');
};

const learnMoreCategories = [
  {
    title: 'Environment and Environmental Governance',
    keywords: 'environment, pollution control, sustainability, environmental quality',
    summary: 'National-level environmental laws, policies, and action plans that guide environmental protection, pollution control, sustainable production, waste management, and environmental quality improvement in Sri Lanka.',
    docs: [
      'National Environmental Act No. 47 of 1980',
      'National Environment Policy 2003',
      'National Environment Policy 2022',
      'Policy on Siting of High-Polluting Industries',
      'National Policy on Management of Chemicals',
      'National Framework on Eco Labelling in Sri Lanka',
      'National Policy on Environmentally Sensitive Areas in Sri Lanka',
      'National Policy on Waste Management',
      'National Policy and Strategy on Cleaner Production for the Health Sector',
      'National Policy on Green Procurement',
      'National Policy on Sustainable Consumption and Production for Sri Lanka',
      'National Environmental Action Plan 1992-1996',
      'National Environmental Action Plan 2022-2030',
      'National Action Plan on Plastic Waste Management 2021-2030',
    ],
  },
  {
    title: 'Land Use, Land Management, and Settlement',
    keywords: 'land, reclamation, state land, land use',
    summary: 'Documents related to land ownership, land use planning, land reclamation, settlement planning, and state land management around wetlands and connected landscapes.',
    docs: [
      'State Lands Ordinance No. 8 of 1947',
      'National Land Use Policy of Sri Lanka 2007',
      'Sri Lanka Land Reclamation and Development Corporation Act No. 15 of 1968',
      'Town and Country Planning Ordinance No. 13 of 1946',
    ],
  },
  {
    title: 'Urban Development, Local Authorities, and Infrastructure',
    keywords: 'urban, municipal, councils, development',
    summary: 'Laws and institutional frameworks for urban development, municipal governance, infrastructure planning, and local authority responsibilities in urban and peri-urban wetland areas.',
    docs: [
      'Urban Development Authority Law No. 41 of 1978',
      'Urban Development Projects Special Provisions Act No. 2 of 1980',
      'Municipal Councils Ordinance No. 29 of 1947',
      'Urban Councils Ordinance No. 61 of 1939',
      'Pradeshiya Sabha Act No. 15 of 1987',
      'Health Services Act No. 12 of 1952',
    ],
  },
  {
    title: 'River Basin and Large-Scale Development Authorities',
    keywords: 'river basin, irrigation schemes, regional development',
    summary: 'Institutional documents related to large-scale development, river basin management, irrigation development, and regional planning.',
    docs: ['Mahaweli Authority of Sri Lanka Act No. 23 of 1979'],
  },
  {
    title: 'Biodiversity, Wildlife, and Ecosystem Conservation',
    keywords: 'biodiversity, wildlife, fauna, flora, protected areas, mangroves',
    summary: 'Laws, policies, and strategies for wildlife conservation, biodiversity protection, protected areas, mangroves, invasive alien species, and traditional biodiversity knowledge.',
    docs: [
      'Fauna and Flora Protection Ordinance No. 2 of 1937',
      'Fauna and Flora Protection Amendment Act No. 49 of 1993',
      'Fauna and Flora Protection Amendment Act No. 22 of 2009',
      'Wildlife Policy 1994',
      'National Heritage Wilderness Areas Act No. 3 of 1988',
      'National Policy on Conservation and Sustainable Utilization of Mangrove Ecosystems 2020',
      'National Policy on Invasive Alien Species 2016',
      'National Policy and Strategies on Traditional Knowledge and Practices Related to Biodiversity',
      'National Policy on Access to Biological Material and Fair and Equitable Benefit Sharing',
      'National Biodiversity Strategic Action Plan 2016-2022',
      'Western Provincial Biodiversity Profile and Conservation Action Plan 2017',
      'Butterfly Conservation Action Plan 2014',
    ],
  },
  {
    title: 'Forests, Trees, and Vegetation',
    keywords: 'forest, trees, vegetation, felling',
    summary: 'Forest conservation, vegetation management, legal controls on tree felling, and wider forest protection policy.',
    docs: [
      'Forest Ordinance No. 16 of 1907',
      'National Forest Policy of Sri Lanka',
      'Felling of Trees Control Act No. 9 of 1951',
    ],
  },
  {
    title: 'Wetlands, Coastal, and Marine Resources',
    keywords: 'wetland, coastal, marine, fisheries, aquatic',
    summary: 'A core Marsh Warden category covering wetland policy, coastal conservation, marine pollution, fisheries, aquatic resources, wetland zoning, and management strategies.',
    docs: [
      'National Wetland Policy and Strategy 2006',
      'Coast Conservation Act No. 57 of 1981',
      'Marine Pollution Prevention Act No. 35 of 2008',
      'Fisheries and Aquatic Resources Act No. 2 of 1996',
      'National Fisheries and Aquaculture Policy 2018',
      'National Aquaculture Development Authority of Sri Lanka Act No. 53 of 1998',
      'National Aquatic Resources Research and Development Agency Act No. 54 of 1981',
      'Wetland Management Zoning Plan 2006',
      'Metro Colombo Wetland Management Strategy 2016',
    ],
  },
  {
    title: 'Water Resources, Rivers, and Irrigation',
    keywords: 'water, river, irrigation, watershed, flood',
    summary: 'Legal and policy documents about water resources, irrigation, river valleys, flood protection, watersheds, catchments, and water source conservation.',
    docs: [
      'Irrigation Ordinance No. 32 of 1946',
      'Water Resources Board Act No. 29 of 1964',
      'National Water Resources Policy and Institutional Arrangements',
      'National Watershed Management Policy 2004',
      'Flood Protection Ordinance No. 4 of 1924',
      'River Valleys Development Board Act No. 4 of 1975',
      'National Policy on Protection and Conservation of Water Sources, their Catchments and Reservations 2014',
      'Water Hyacinth Ordinance No. 4 of 1909',
    ],
  },
  {
    title: 'Agriculture, Soil, and Agro-Environment',
    keywords: 'agriculture, soil, pesticides, agrarian',
    summary: 'Agricultural land, paddy lands, soil conservation, pesticides, plant protection, and cleaner production in agriculture.',
    docs: [
      'Agrarian Development Act No. 46 of 2000',
      'Sri Lanka National Agriculture Policy',
      'Soil Conservation Act No. 25 of 1951',
      'Control of Pesticides Act No. 33 of 1980',
      'National Policy and Strategy on Cleaner Production for the Agriculture Sector 2012',
      'Plant Protection Act No. 35 of 1999',
    ],
  },
  {
    title: 'Climate Change, Disaster Risk, and Energy',
    keywords: 'climate change, disaster, resilience, energy',
    summary: 'Climate policies, adaptation strategies, disaster plans, nationally determined contributions, and energy frameworks connected to wetland resilience, flood mitigation, and carbon storage.',
    docs: [
      'National Climate Change Policy 2012',
      'National Climate Change Policy 2023',
      'Updated Nationally Determined Contributions Sri Lanka 2021',
      'National Policy on Disaster Management 2010',
      'Sri Lanka Sustainable Energy Authority Act No. 35 of 2007',
      'National Climate Change Adaptation Strategy for Sri Lanka 2011-2016',
      'National Adaptation Plan 2016-2025',
      'Nationally Determined Contributions Implementation Plan',
      'National Disaster Management Plan 2013-2017',
    ],
  },
  {
    title: 'Minerals, Mining, and Construction Resources',
    keywords: 'minerals, mining, sand, construction',
    summary: 'Mineral resources, mining, sand extraction, and construction materials that can affect river systems, wetlands, groundwater, and nearby ecosystems.',
    docs: [
      'Mines and Minerals Act No. 33 of 1992',
      'National Mineral Policy',
      'National Policy on Sand as a Resource for the Construction Industry',
    ],
  },
];

const strategicDocs = [
  ['Metro Colombo Wetland Management Strategy 2016', 'A foundational document for urban wetland protection in Colombo, covering zoning, institutional coordination, public education, and site-based stewardship.'],
  ['National Wetland Policy and Strategy 2006', 'National policy direction for wetland conservation, sustainable use, research, awareness, institutional coordination, and legal protection.'],
  ['National Biodiversity Strategic Action Plan 2016-2022', 'A national roadmap for biodiversity conservation, ecosystem restoration, protected areas, and institutional responsibilities.'],
  ['National Adaptation Plan for Climate Change 2016-2025', 'Climate adaptation priorities where wetlands support flood control, water regulation, biodiversity protection, and resilience.'],
  ['National Environmental Act No. 47 of 1980', 'A central legal framework for environmental regulation, pollution control, environmental assessment, and institutional oversight.'],
];

const exampleQuestions = [
  'What does the National Environmental Act say about pollution control?',
  'Which laws are relevant to wetland protection in Sri Lanka?',
  'What are the main objectives of the Metro Colombo Wetland Management Strategy?',
  'Which institutions are responsible for urban wetland management?',
  'Compare the National Wetland Policy and the Metro Colombo Wetland Management Strategy.',
  'Create a table of documents related to biodiversity conservation.',
];

const promptStarters = [
  'What are the main objectives of the National Wetland Policy?',
  'List all documents related to wetlands and coastal resources.',
  'Compare the National Environmental Act and the National Environment Policy.',
  'Summarize the Metro Colombo Wetland Management Strategy.',
  'Explain how wetlands help reduce flood risk.',
  'Find clauses related to land reclamation.',
  'Create a table of policies related to biodiversity.',
  'Give steps for identifying relevant laws for a wetland development issue.',
];

const websiteFeatures = [
  ['Suggested Questions', 'Guides students, researchers, and first-time users toward useful legal and policy searches.'],
  ['Document Explorer', 'Lets users browse categorized acts, policies, strategies, and action plans by topic, keyword, year, or institution.'],
  ['Source Panel', 'Shows which documents were used to generate each answer, improving transparency and verification.'],
  ['New Session', 'Starts a new research task without mixing previous conversation history.'],
  ['Clear History', 'Helps users manage privacy and remove previous queries when working with sensitive topics.'],
  ['Export Answer', 'Saves useful responses for reports, academic writing, policy reviews, planning documents, or future reference.'],
];

function LearnMorePage({ onBack }) {
  return (
    <div className="mw-learn-page">
      <div className="mw-auth-research-badge" aria-label="Powered by IWMI Research">
        <span aria-hidden="true">🌎</span>
        <span>Powered by IWMI Research</span>
      </div>
      <button type="button" className="mw-learn-back" onClick={onBack}>
        <span aria-hidden="true">←</span>
        Back to sign in
      </button>

      <main className="mw-learn-shell">
        <section className="mw-learn-hero">
          <div className="mw-learn-leaf" aria-hidden="true">🌿</div>
          <p className="mw-learn-kicker">Digital Guardian of Sri Lankan Wetlands</p>
          <h1>Marsh Warden</h1>
          <p>
            Marsh Warden is a digital knowledge assistant that transforms static legal PDFs, policy reports, strategies,
            action plans, and institutional documents into an interactive knowledge base for Sri Lankan wetland and
            environmental governance.
          </p>
        </section>

        <section className="mw-learn-grid mw-learn-three">
          {[
            ['Educate', 'Help users understand the ecological, legal, and social importance of wetlands such as Kolonnawa Marsh, Thalangama Tank, Beddagana Biodiversity Park, and other Colombo Metropolitan Region ecosystems.'],
            ['Navigate', 'Search and retrieve information from more than 70 legal acts, policies, strategies, action plans, and institutional documents related to environmental management in Sri Lanka.'],
            ['Protect', 'Support citizens, students, researchers, planners, policymakers, and conservation officers with reliable information for wetland protection, land use, biodiversity, and climate resilience.'],
          ].map(([title, text]) => (
            <article className="mw-learn-card" key={title}>
              <h2>{title}</h2>
              <p>{text}</p>
            </article>
          ))}
        </section>

        <section className="mw-learn-section">
          <h2>What Users Can Do</h2>
          <div className="mw-learn-list-grid">
            {[
              'Search for specific clauses, legal provisions, or policy statements.',
              'Understand how laws relate to wetlands, biodiversity, land use, pollution, and water resources.',
              'Compare environmental acts, policies, and action plans.',
              'Learn about protected areas, mangroves, aquatic resources, and conservation strategies.',
              'Identify responsibilities of institutions involved in environmental governance.',
              'Access simplified explanations of complex legal and policy documents.',
              'Support academic research, project reports, planning work, and environmental decisions.',
            ].map(item => <div key={item} className="mw-learn-pill">{item}</div>)}
          </div>
        </section>

        <section className="mw-learn-section">
          <h2>Main Document Categories</h2>
          <div className="mw-category-grid">
            {learnMoreCategories.map(category => (
              <article className="mw-category-card" key={category.title}>
                <h3>{category.title}</h3>
                <p className="mw-category-keywords">{category.keywords}</p>
                <p>{category.summary}</p>
                <details>
                  <summary>Key documents</summary>
                  <ul>
                    {category.docs.map(doc => <li key={doc}>{doc}</li>)}
                  </ul>
                </details>
              </article>
            ))}
          </div>
        </section>

        <section className="mw-learn-section">
          <h2>Key Strategic Documents</h2>
          <div className="mw-learn-grid">
            {strategicDocs.map(([title, text]) => (
              <article className="mw-learn-card" key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mw-learn-section mw-learn-split">
          <div>
            <h2>Example Questions</h2>
            <ul className="mw-learn-clean-list">
              {exampleQuestions.map(question => <li key={question}>{question}</li>)}
            </ul>
          </div>
          <div>
            <h2>Prompting Guide</h2>
            <ul className="mw-learn-clean-list">
              {promptStarters.map(prompt => <li key={prompt}>{prompt}</li>)}
            </ul>
          </div>
        </section>

        <section className="mw-learn-section">
          <h2>Recommended Website Features</h2>
          <div className="mw-learn-grid mw-learn-three">
            {websiteFeatures.map(([title, text]) => (
              <article className="mw-learn-card" key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mw-learn-section mw-learn-closing">
          <h2>Why Marsh Warden Matters</h2>
          <p>
            Wetlands are essential for biodiversity, flood control, water purification, climate resilience, urban cooling,
            and community well-being. In rapidly urbanizing areas such as Colombo, wetlands face pressure from land
            reclamation, pollution, infrastructure development, invasive species, and poor waste management.
          </p>
          <p>
            Marsh Warden provides a practical bridge between complex environmental documents and everyday users. By making
            Sri Lanka's environmental laws, policies, strategies, and action plans easier to search, understand, and apply,
            it supports wetland conservation, environmental education, public participation, and sustainable planning.
          </p>
        </section>
      </main>

      <style>{`
        .mw-learn-page {
          position: relative;
          width: 100vw;
          height: 100vh;
          overflow-y: auto;
          overflow-x: hidden;
          padding: 88px 24px 40px;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          color: #f8fafc;
          background: linear-gradient(rgba(3, 12, 24, 0.62), rgba(3, 12, 24, 0.86)), url(${authBackground}) center / cover fixed no-repeat;
        }
        .mw-learn-shell {
          width: min(1180px, 100%);
          margin: 0 auto;
          display: grid;
          gap: 22px;
        }
        .mw-learn-back {
          position: fixed;
          top: 22px;
          left: 24px;
          z-index: 6;
          height: 38px;
          border: 1px solid rgba(255,255,255,0.34);
          border-radius: 999px;
          padding: 0 15px;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: #f8fafc;
          background: rgba(7, 16, 28, 0.32);
          box-shadow: 0 14px 32px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.24);
          backdrop-filter: blur(10px) saturate(1.18);
          -webkit-backdrop-filter: blur(10px) saturate(1.18);
          cursor: pointer;
          font-weight: 800;
        }
        .mw-auth-research-badge {
          position: fixed;
          top: 22px;
          right: 56px;
          z-index: 6;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          min-height: 36px;
          padding: 8px 14px;
          border-radius: 999px;
          border: 1px solid rgba(255,255,255,0.42);
          background: rgba(7, 16, 28, 0.28);
          color: #f8fafc;
          font-size: 12px;
          font-weight: 800;
          box-shadow: 0 14px 32px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.42);
          backdrop-filter: blur(10px) saturate(1.18);
          -webkit-backdrop-filter: blur(10px) saturate(1.18);
        }
        .mw-auth-research-badge span:first-child {
          font-size: 15px;
          line-height: 1;
        }
        .mw-learn-hero {
          min-height: 360px;
          display: grid;
          place-items: center;
          text-align: center;
          align-content: center;
          gap: 14px;
          padding: 60px 22px;
        }
        .mw-learn-leaf {
          font-size: 48px;
          filter: drop-shadow(0 0 18px rgba(166,232,91,0.64));
        }
        .mw-learn-kicker {
          margin: 0;
          color: #a6e85b;
          font-weight: 900;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          font-size: 12px;
        }
        .mw-learn-hero h1 {
          margin: 0;
          font-family: Georgia, "Times New Roman", serif;
          font-size: clamp(52px, 8vw, 96px);
          line-height: 0.95;
          text-shadow: 0 8px 26px rgba(0,0,0,0.48);
        }
        .mw-learn-hero p {
          margin: 0;
          max-width: 850px;
          font-size: clamp(16px, 1.6vw, 21px);
          line-height: 1.65;
          font-weight: 600;
          color: rgba(248,250,252,0.92);
        }
        .mw-learn-section,
        .mw-learn-card,
        .mw-category-card,
        .mw-learn-closing {
          border: 1px solid rgba(255,255,255,0.14);
          background: rgba(7, 16, 28, 0.54);
          box-shadow: 0 18px 46px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.08);
          backdrop-filter: blur(12px) saturate(1.12);
          -webkit-backdrop-filter: blur(12px) saturate(1.12);
        }
        .mw-learn-section {
          border-radius: 18px;
          padding: clamp(20px, 3vw, 34px);
        }
        .mw-learn-section h2,
        .mw-learn-card h2,
        .mw-learn-card h3,
        .mw-category-card h3 {
          margin: 0 0 12px;
          color: #ffffff;
        }
        .mw-learn-grid,
        .mw-category-grid,
        .mw-learn-list-grid {
          display: grid;
          gap: 16px;
        }
        .mw-learn-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .mw-learn-three {
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }
        .mw-category-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .mw-learn-list-grid {
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }
        .mw-learn-card,
        .mw-category-card {
          border-radius: 16px;
          padding: 18px;
        }
        .mw-learn-card p,
        .mw-category-card p,
        .mw-learn-closing p {
          margin: 0;
          color: rgba(226,232,240,0.88);
          line-height: 1.58;
        }
        .mw-learn-pill {
          border-radius: 14px;
          padding: 13px 14px;
          background: rgba(46, 201, 111, 0.16);
          border: 1px solid rgba(166,232,91,0.22);
          color: #eaffd6;
          font-weight: 700;
          line-height: 1.45;
        }
        .mw-category-keywords {
          color: #9be445 !important;
          font-size: 13px;
          font-weight: 800;
          margin-bottom: 10px !important;
        }
        .mw-category-card details {
          margin-top: 14px;
        }
        .mw-category-card summary {
          cursor: pointer;
          color: #8fd0ff;
          font-weight: 900;
        }
        .mw-category-card ul,
        .mw-learn-clean-list {
          margin: 12px 0 0;
          padding-left: 20px;
          color: rgba(226,232,240,0.9);
          line-height: 1.65;
        }
        .mw-learn-split {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 22px;
        }
        .mw-learn-closing {
          border-radius: 18px;
          padding: clamp(24px, 4vw, 42px);
        }
        .mw-learn-closing p + p {
          margin-top: 14px;
        }
        @media (max-width: 900px) {
          .mw-learn-grid,
          .mw-learn-three,
          .mw-category-grid,
          .mw-learn-list-grid,
          .mw-learn-split {
            grid-template-columns: 1fr;
          }
          .mw-learn-page {
            padding: 82px 14px 30px;
          }
          .mw-learn-back {
            top: 14px;
            left: 14px;
          }
          .mw-auth-research-badge {
            top: 14px;
            right: 14px;
          }
        }
      `}</style>
    </div>
  );
}

// -----------------------------------------------------------------------------
// App
// -----------------------------------------------------------------------------
export default function App() {
  const [user,             setUser]             = useState(null);
  const [messages,         setMessages]         = useState([]);
  const [inputText,        setInputText]        = useState('');
  const [isLoading,        setIsLoading]        = useState(false);
  const isLoadingRef                            = useRef(false);
  const [darkMode,         setDarkMode]         = useState(true);
  const [sidebarOpen,      setSidebarOpen]      = useState(true);
  const [isMobileAppMode,  setIsMobileAppMode]  = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('checking');
  const [selectedModel,    setSelectedModel]    = useState('gemini-2.5-flash');
  const [availableModels,  setAvailableModels]  = useState([]);
  const [showSrcPanel,     setShowSrcPanel]     = useState(false);
  const [currentSources,   setCurrentSources]   = useState([]);
  const [feedbackDrafts, setFeedbackDrafts] = useState({});
  const [activeInfoPopup, setActiveInfoPopup] = useState(null);
  const [activeHeaderSlide, setActiveHeaderSlide] = useState(0);
  const [showFullWelcome, setShowFullWelcome] = useState(true);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
  const [showLearnMorePage, setShowLearnMorePage] = useState(false);
  const messagesEndRef                          = useRef(null);
  const inputRef                                = useRef(null);
  const currentSessionId                        = 'stateless';
  const userAvatarUrl                           = user?.picture || user?.photoURL || '';

  // -- Auth callback handling -----------------------------------------------
  useEffect(() => {
    const stored = loadUser();
    if (stored) setUser(stored);
  }, []);

  useEffect(() => { if (user) initApp(); }, [user]);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)');
    const syncMobileMode = event => {
      const isMobile = event.matches;
      setIsMobileAppMode(isMobile);
      setSidebarOpen(!isMobile);
    };

    syncMobileMode(media);
    if (media.addEventListener) {
      media.addEventListener('change', syncMobileMode);
      return () => media.removeEventListener('change', syncMobileMode);
    }
    media.addListener(syncMobileMode);
    return () => media.removeListener(syncMobileMode);
  }, []);

  useEffect(() => {
    setAvatarLoadFailed(false);
  }, [userAvatarUrl]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior:'smooth' }); }, [messages]);

  useEffect(() => {
    const slideTimer = window.setInterval(() => {
      setActiveHeaderSlide(prev => (prev + 1) % headerSlides.length);
    }, 5000);

    return () => window.clearInterval(slideTimer);
  }, []);

  // -- App init -------------------------------------------------------------
  const initApp = async () => {
    await checkConnection();
    await fetchModels();
    setShowFullWelcome(true);
  };

  const checkConnection = async () => {
    try {
      const r = await fetch(`${API_URL}/api/health`);
      const d = await r.json();
      setConnectionStatus(d.status === 'healthy' ? 'connected' : 'error');
    } catch {
      setConnectionStatus('disconnected');
    }
  };

  const fetchModels = async () => {
    try {
      const r = await fetch(`${API_URL}/api/models`);
      const d = await r.json();
      if (d.available_models) {
        setAvailableModels(d.available_models);
        if (d.current_model) setSelectedModel(d.current_model);
      }
    } catch { /* silent */ }
  };

  const welcomeMsg = () => ({
    id: 1,
    text: "Welcome to Marsh Warden! \u{1F33F} I'm your AI-powered assistant for wetland conservation and environmental policy analysis in Sri Lanka. Ask me anything about conservation strategies, regulatory frameworks, ecosystem services, or climate adaptation.",
    isUser: false,
  });

  // -- New chat -------------------------------------------------------------
  const handleNewChat = async () => {
    setMessages([]);
    setInputText('');
    setShowFullWelcome(false);
  };

  const handleClearChat = () => {
    setMessages([]);
    setInputText('');
    setShowFullWelcome(false);
  };

  const handleExportChatAsPdf = () => {
    const exportMessages = messages.filter(msg => !msg.isThinking && String(msg.text || '').trim());

    if (!exportMessages.length) {
      window.alert('No chat messages to export yet.');
      return;
    }

    const generatedAt = new Date().toLocaleString();
    const userName = user?.name || 'Guest';
    const rows = exportMessages.map((msg, index) => `
      <section class="mw-message ${msg.isUser ? 'mw-user' : 'mw-assistant'}">
        <div class="mw-message-meta">
          <span>${msg.isUser ? 'Question' : 'Marsh Warden'}</span>
          <small>#${index + 1}</small>
        </div>
        <div class="mw-message-body">
          ${renderExportMarkdown(msg.text)}
        </div>
      </section>
    `).join('');

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      window.alert('Please allow popups to export the chat as PDF.');
      return;
    }

    printWindow.document.open();
    printWindow.document.write(`<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Marsh Warden Chat Export</title>
          <style>
            @page { size: A4; margin: 16mm; }
            * { box-sizing: border-box; }
            body { margin: 0; background: #eef7f1; color: #10231b; font-family: Arial, Helvetica, sans-serif; line-height: 1.5; }
            .mw-export-page { max-width: 820px; margin: 0 auto; background: #ffffff; border: 1px solid #d8e8dd; border-radius: 18px; overflow: hidden; box-shadow: 0 18px 45px rgba(31, 91, 70, 0.12); }
            .mw-export-hero { padding: 26px 30px; background: linear-gradient(135deg, #2f8f6d, #3fa57f); color: #ffffff; }
            .mw-export-brand { display: inline-flex; align-items: center; gap: 8px; padding: 7px 12px; border-radius: 999px; background: rgba(255,255,255,0.18); border: 1px solid rgba(255,255,255,0.32); font-size: 12px; font-weight: 700; margin-bottom: 16px; }
            h1 { margin: 0 0 6px; font-size: 28px; letter-spacing: 0; }
            .mw-export-subtitle { margin: 0; opacity: 0.92; font-size: 13px; }
            .mw-export-summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; padding: 16px 30px; background: #f8fcf9; border-bottom: 1px solid #d8e8dd; }
            .mw-export-summary div { padding: 10px 12px; border-radius: 10px; background: #ffffff; border: 1px solid #e2eee6; }
            .mw-export-summary span { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; color: #5e7d6d; font-weight: 800; margin-bottom: 3px; }
            .mw-export-summary strong { font-size: 13px; color: #173c2e; }
            .mw-export-content { padding: 24px 30px 30px; }
            .mw-message { page-break-inside: avoid; margin: 0 0 18px; border-radius: 14px; border: 1px solid #dce9e0; overflow: hidden; background: #ffffff; }
            .mw-message-meta { display: flex; justify-content: space-between; align-items: center; padding: 9px 12px; font-size: 12px; font-weight: 800; background: #edf8f1; color: #15543e; border-bottom: 1px solid #dce9e0; }
            .mw-message-meta small { color: #6f8878; font-weight: 700; }
            .mw-user .mw-message-meta { background: #eaf4ff; color: #184e77; }
            .mw-message-body { padding: 14px 16px 16px; font-size: 13px; }
            .mw-export-paragraph { margin: 0 0 10px; }
            h2, h3, h4 { color: #143c2e; margin: 16px 0 8px; page-break-after: avoid; }
            h2 { font-size: 18px; }
            h3 { font-size: 16px; }
            h4 { font-size: 14px; }
            .mw-export-bullet { display: flex; gap: 8px; align-items: flex-start; margin: 0 0 7px; }
            .mw-export-bullet span { color: #2f8f6d; font-weight: 900; }
            .mw-export-bullet p { margin: 0; }
            .mw-export-table { width: 100%; border-collapse: collapse; table-layout: auto; margin: 14px 0 16px; font-size: 11.5px; page-break-inside: avoid; }
            .mw-export-table th { background: #dff3e7; color: #103f2e; text-align: left; font-weight: 800; border: 1px solid #b9d9c6; padding: 8px; vertical-align: top; }
            .mw-export-table td { border: 1px solid #cfe2d6; padding: 8px; vertical-align: top; word-break: break-word; }
            .mw-export-table tr:nth-child(even) td { background: #f7fbf8; }
            .mw-export-footer { margin-top: 22px; padding-top: 14px; border-top: 1px solid #dce9e0; color: #6b7f73; font-size: 11px; text-align: center; }
            @media print {
              body { background: #ffffff; }
              .mw-export-page { box-shadow: none; border-radius: 0; border: none; }
              .mw-message, .mw-export-table { break-inside: avoid; }
            }
          </style>
        </head>
        <body>
          <main class="mw-export-page">
            <header class="mw-export-hero">
              <div class="mw-export-brand"><span>&#127760;</span><span>Powered by IWMI Research</span></div>
              <h1>Marsh Warden Chat Export</h1>
              <p class="mw-export-subtitle">Wetland Information &amp; Conservation Policy Assistant - Sri Lanka</p>
            </header>
            <section class="mw-export-summary">
              <div><span>User</span><strong>${escapeExportHtml(userName)}</strong></div>
              <div><span>Exported</span><strong>${escapeExportHtml(generatedAt)}</strong></div>
              <div><span>Messages</span><strong>${exportMessages.length}</strong></div>
            </section>
            <section class="mw-export-content">
              ${rows}
              <footer class="mw-export-footer">Marsh Warden - Evidence-Based Wetland Conservation Decisions</footer>
            </section>
          </main>
          <script>
            window.onload = () => {
              window.focus();
              setTimeout(() => window.print(), 250);
            };
          </script>
        </body>
      </html>`);
    printWindow.document.close();
  };

  // -- Send message (single response) ---------------------------------------
  const handleSendMessage = async () => {
    if (!inputText.trim() || isLoading) return;
    const userCount = messages.filter(m => m.isUser).length;
    if (userCount >= QUESTION_LIMIT) return;

    setShowFullWelcome(false);
    const mode        = 'fast';
    const userMessage = { id: Date.now(), text: inputText, isUser: true, mode };
    setMessages(prev => [...prev, userMessage]);
    const currentInput = inputText;
    setInputText('');
    isLoadingRef.current = true;
    setIsLoading(true);

    const aiId = Date.now() + 1;
    setMessages(prev => [...prev, {
      id: aiId, text: '', isUser: false, sources: [], isThinking: true, mode,
      loadingText: 'Searching evidence and preparing the answer...',
    }]);

    try {
      const res = await fetchWithRetry(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: currentInput, mode }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const json = await res.json();
      setMessages(prev => prev.map(m =>
        m.id === aiId
          ? {
              ...m,
              text: json.answer,
              sources: [],
              citations: json.citations || [],
              evidenceSummary: json.evidence_summary || [],
              quality: json.quality || {},
              confidence: json.confidence,
              cache: json.cache || { hit: false },
              isThinking: false,
            }
          : m
      ));
    } catch (err) {
      const isAbort = err?.name === 'AbortError';
      setMessages(prev => prev.map(m =>
        m.id === aiId ? {
          ...m,
          text: isAbort
            ? '⚠️ The request took too long. Retrying or asking a shorter question may help.'
            : `❌ Network error: ${err.message}`,
          isThinking: false,

        } : m
      ));
      if (!isAbort) { setConnectionStatus('disconnected'); setTimeout(checkConnection, 2000); }
    } finally {
      isLoadingRef.current = false;
      setIsLoading(false);
      setMessages(prev => prev.map(m => m.id === aiId ? { ...m, isThinking: false } : m));
      setTimeout(() => { inputRef.current?.focus(); }, 300);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); }
  };

  const submitFeedback = async (messageId, rating) => {
    const draft = feedbackDrafts[messageId] || {};
    try {
      await fetch(`${API_URL}/api/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: currentSessionId,
          message_id: String(messageId),
          rating,
          comment: draft.comment || '',
          metadata: { mode: 'fast' },
        }),
      });
      setFeedbackDrafts(prev => ({
        ...prev,
        [messageId]: { ...(prev[messageId] || {}), submitted: rating },
      }));
    } catch {
      setFeedbackDrafts(prev => ({
        ...prev,
        [messageId]: { ...(prev[messageId] || {}), error: 'Feedback failed' },
      }));
    }
  };

  const userCount = messages.filter(m => m.isUser).length;
  const topOffset = connectionStatus !== 'connected' ? '32px' : 0;
  // -------------------------------------------------------------------------
  // RENDER - Login gate
  // -------------------------------------------------------------------------
  if (!user && showLearnMorePage) {
    return <LearnMorePage onBack={() => setShowLearnMorePage(false)} />;
  }

  if (!user) return (
    <div className="mw-auth-page">
      <div className="mw-auth-research-badge" aria-label="Powered by IWMI Research">
        <span aria-hidden="true">🌎</span>
        <span>Powered by IWMI Research</span>
      </div>
      <div className="mw-auth-shell">
        <section className="mw-auth-brand">
          <div className="mw-brand-logo" aria-hidden="true">
            <svg width="88" height="88" viewBox="0 0 96 96" fill="none">
              <path d="M30 68c14-19 29-31 45-40" stroke="#9be445" strokeWidth="5" strokeLinecap="round"/>
              <path d="M44 51c-13-5-18-14-15-27 12 5 17 14 15 27Z" fill="#a4df45"/>
              <path d="M55 42c-11-9-12-19-4-31 10 9 11 20 4 31Z" fill="#c6f168"/>
              <path d="M62 55c-13 2-22-2-28-13 13-3 23 1 28 13Z" fill="#7dcc3e"/>
              <path d="M74 41c-12 4-21 1-27-9 12-5 22-2 27 9Z" fill="#a8e75b"/>
              <path d="M56 69c-12 1-20-3-25-13 12-2 21 2 25 13Z" fill="#77bf39"/>
            </svg>
          </div>
          <h1 className="mw-brand-title">
            <span>Marsh</span>
            <span>Warden</span>
          </h1>
          <p className="mw-brand-subtitle">
            Wetland Conservation &amp; Policy Research Portal &mdash; Sri Lanka
          </p>
          <div className="mw-brand-rule" aria-hidden="true">
            <span></span>
            <b></b>
            <span></span>
          </div>
          <button
            type="button"
            className="mw-learn-more-button"
            onClick={() => setShowLearnMorePage(true)}
          >
            <span>Learn More</span>
            <span className="mw-learn-more-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M5 12h13" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                <path d="m13 6 6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </button>
          <p className="mw-brand-copy">
            Connecting data, people and nature<br />
            for a sustainable future.
          </p>
          <div className="mw-brand-features">
            <div className="mw-brand-feature">
              <span className="mw-feature-icon mw-feature-green">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M20 4C10 4 5 8.8 5 16.5c0 1.1.2 2.1.7 3 1-.2 2.2-.6 3.5-1.3C15.8 14.8 18.7 9.4 20 4Z" fill="currentColor"/>
                  <path d="M4 20c3-6.1 7.2-9.2 12.4-11.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/>
                </svg>
              </span>
              <div>
                <strong>Protect<br />Wetlands</strong>
                <p>Preserve life</p>
              </div>
            </div>
            <div className="mw-brand-feature">
              <span className="mw-feature-icon mw-feature-blue">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M5 19V9h3v10H5Zm5 0V5h3v14h-3Zm5 0v-7h3v7h-3Z" fill="currentColor"/>
                  <path d="M4 20h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                </svg>
              </span>
              <div>
                <strong>Research<br />Insights</strong>
                <p>Data that matters</p>
              </div>
            </div>
            <div className="mw-brand-feature">
              <span className="mw-feature-icon mw-feature-purple">
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8 1a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM3.5 19c.5-3.4 2.2-5.2 4.5-5.2s4 1.8 4.5 5.2h-9Zm8.4 0c.4-2.4 1.8-3.8 4.1-3.8 2.2 0 3.6 1.4 4.1 3.8h-8.2Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/>
                </svg>
              </span>
              <div>
                <strong>Collaborate<br />Better</strong>
                <p>Stronger impact</p>
              </div>
            </div>
          </div>
          <p className="mw-brand-quote">
            <span>&ldquo;</span>Healthy wetlands, thriving tomorrow.&rdquo;
          </p>
        </section>

        <section className="mw-auth-panel">
          <div className="mw-auth-card-logo">
            <svg width="78" height="78" viewBox="0 0 96 96" fill="none" aria-hidden="true">
              <circle cx="48" cy="48" r="40" fill="#06452d"/>
              <path d="M30 68c14-19 29-31 45-40" stroke="#9be445" strokeWidth="5" strokeLinecap="round"/>
              <path d="M44 51c-13-5-18-14-15-27 12 5 17 14 15 27Z" fill="#a4df45"/>
              <path d="M55 42c-11-9-12-19-4-31 10 9 11 20 4 31Z" fill="#c6f168"/>
              <path d="M62 55c-13 2-22-2-28-13 13-3 23 1 28 13Z" fill="#7dcc3e"/>
              <path d="M74 41c-12 4-21 1-27-9 12-5 22-2 27 9Z" fill="#a8e75b"/>
            </svg>
          </div>
          <h2>Welcome Back</h2>
          <span className="mw-auth-accent" />
          <p className="mw-auth-panel-copy">
            Sign in to access the Wetland Conservation<br />
            &amp; Policy Research Portal
          </p>
          <Login onLogin={setUser} />
          <div className="mw-auth-security">
            <span>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 3.3 20 6v5.6c0 4.6-3.2 7.8-8 9.1-4.8-1.3-8-4.5-8-9.1V6l8-2.7Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
                <path d="M9 12.1l2 2 4-4.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </span>
            <div>
              <strong>Your data is secure and private</strong>
              <p>We respect your privacy</p>
            </div>
          </div>
          <img className="mw-auth-footer-art" src={loginFooter} alt="" aria-hidden="true" />
        </section>
      </div>

      <div className="mw-auth-secure-note">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M7 11V8a5 5 0 0 1 10 0v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          <path d="M6 11h12v9H6v-9Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
        </svg>
        Secure sign-in for WCPA Research Portal
      </div>

      <style>{`
        .mw-auth-page {
          position: relative;
          height: 100vh;
          width: 100vw;
          display: grid;
          place-items: center;
          overflow: hidden;
          padding: 16px;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          background: url(${authBackground}) center / cover no-repeat;
          color: #f8fafc;
        }
        .mw-auth-research-badge {
          position: absolute;
          top: 22px;
          right: 56px;
          z-index: 3;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          min-height: 36px;
          padding: 8px 14px;
          border-radius: 999px;
          border: 1px solid rgba(255,255,255,0.42);
          background: rgba(7, 16, 28, 0.22);
          color: #f8fafc;
          font-size: 12px;
          font-weight: 800;
          box-shadow: 0 14px 32px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.42);
          backdrop-filter: blur(10px) saturate(1.18);
          -webkit-backdrop-filter: blur(10px) saturate(1.18);
        }
        .mw-auth-research-badge span:first-child {
          font-size: 15px;
          line-height: 1;
        }
        .mw-auth-shell {
          position: relative;
          width: min(1480px, calc(100vw - 32px));
          height: calc(100vh - 32px);
          max-height: 1024px;
          display: grid;
          grid-template-columns: minmax(500px, 1fr) minmax(430px, 590px);
          gap: clamp(34px, 4.2vw, 64px);
          align-items: center;
          padding: clamp(28px, 5.2vh, 70px) clamp(36px, 5.8vw, 90px) clamp(54px, 6.2vh, 82px);
          border-radius: 20px;
          border: 1px solid rgba(185,224,255,0.24);
          box-shadow: inset 0 0 0 1px rgba(255,255,255,0.06), 0 24px 78px rgba(0,0,0,0.42);
          background: transparent;
          transform: scale(0.75);
          transform-origin: center center;
        }
        .mw-auth-brand {
          position: relative;
          z-index: 1;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          height: 100%;
          min-height: 0;
          padding-top: clamp(12px, 5.7vh, 58px);
        }
        .mw-brand-logo {
          width: clamp(58px, 8.8vh, 96px);
          height: clamp(58px, 8.8vh, 96px);
          display: grid;
          place-items: center;
          margin-bottom: 10px;
          filter: drop-shadow(0 0 18px rgba(141,224,55,0.42));
        }
        .mw-brand-logo svg {
          width: 100%;
          height: 100%;
        }
        .mw-brand-title {
          display: flex;
          justify-content: center;
          gap: clamp(12px, 1.5vw, 22px);
          margin: 0;
          font-family: Georgia, "Times New Roman", serif;
          font-size: clamp(44px, min(5vw, 7.2vh), 76px);
          line-height: 1;
          font-weight: 800;
          letter-spacing: 0;
          color: #f5f7fb;
          text-shadow: 0 5px 20px rgba(0,0,0,0.54);
        }
        .mw-brand-title span:last-child {
          color: #a6e85b;
        }
        .mw-brand-subtitle {
          margin: clamp(16px, 2.6vh, 28px) 0 0;
          font-size: clamp(15px, 1.35vw, 20px);
          font-weight: 700;
          text-shadow: 0 2px 10px rgba(0,0,0,0.35);
        }
        .mw-brand-rule {
          display: grid;
          grid-template-columns: 1fr 34px 1fr;
          align-items: center;
          gap: 18px;
          width: min(390px, 80%);
          margin: clamp(18px, 3.4vh, 36px) auto clamp(16px, 2.6vh, 26px);
        }
        .mw-brand-rule span {
          height: 1px;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.38));
        }
        .mw-brand-rule span:last-child {
          background: linear-gradient(90deg, rgba(255,255,255,0.38), transparent);
        }
        .mw-brand-rule b {
          height: 4px;
          border-radius: 999px;
          background: #5ec849;
          box-shadow: 0 0 14px rgba(94,200,73,0.8);
        }
        .mw-learn-more-button {
          width: min(250px, 78%);
          height: 56px;
          border: 1px solid rgba(255,255,255,0.58);
          border-radius: 999px;
          display: inline-grid;
          grid-template-columns: 1fr 46px;
          align-items: center;
          gap: 8px;
          padding: 5px 6px 5px 28px;
          margin: 0 0 clamp(20px, 3vh, 34px);
          color: #ffffff;
          background: linear-gradient(110deg, #2ecb6e 0%, #22b981 34%, #079dd7 68%, #2ecb6e 100%);
          background-size: 220% 100%;
          box-shadow: 0 16px 34px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.28);
          font-family: inherit;
          font-size: 15px;
          font-weight: 900;
          cursor: pointer;
          text-shadow: 0 1px 2px rgba(0,0,0,0.22);
          animation: mwLearnMoreColorFlow 9s cubic-bezier(0.45, 0, 0.2, 1) infinite;
        }
        .mw-learn-more-button:hover {
          transform: translateY(-1px);
          box-shadow: 0 20px 40px rgba(0,0,0,0.32), inset 0 1px 0 rgba(255,255,255,0.34);
        }
        .mw-learn-more-button:active {
          transform: translateY(0);
        }
        .mw-learn-more-arrow {
          width: 42px;
          height: 42px;
          border-radius: 999px;
          display: grid;
          place-items: center;
          border: 1px solid rgba(255,255,255,0.72);
          background: rgba(255,255,255,0.08);
        }
        .mw-learn-more-arrow svg {
          width: 22px;
          height: 22px;
        }
        @keyframes mwLearnMoreColorFlow {
          0%, 100% {
            background-position: 0% 50%;
            filter: brightness(1);
          }
          50% {
            background-position: 100% 50%;
            filter: brightness(1.08);
          }
        }
        .mw-brand-copy {
          margin: 0;
          font-size: clamp(17px, 1.5vw, 22px);
          line-height: 1.45;
          font-weight: 500;
          text-shadow: 0 2px 14px rgba(0,0,0,0.4);
        }
        .mw-brand-features {
          width: min(655px, 100%);
          margin-top: auto;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 18px;
          padding: clamp(12px, 1.8vh, 18px) clamp(14px, 1.5vw, 20px);
          border-radius: 16px;
          border: 1px solid rgba(255,255,255,0.11);
          background: rgba(6,20,24,0.52);
          box-shadow: 0 16px 34px rgba(0,0,0,0.28);
        }
        .mw-brand-feature {
          display: grid;
          grid-template-columns: clamp(46px, 5.6vh, 60px) 1fr;
          gap: clamp(10px, 1vw, 14px);
          align-items: center;
          text-align: left;
        }
        .mw-feature-icon {
          width: clamp(44px, 5.8vh, 58px);
          height: clamp(44px, 5.8vh, 58px);
          border-radius: 999px;
          display: grid;
          place-items: center;
        }
        .mw-feature-icon svg {
          width: 58%;
          height: 58%;
        }
        .mw-feature-green { color: #a5f04d; background: rgba(77,151,38,0.28); border: 2px solid rgba(148,224,64,0.44); }
        .mw-feature-blue { color: #5cc7ff; background: rgba(25,122,178,0.24); border: 2px solid rgba(62,183,250,0.52); }
        .mw-feature-purple { color: #d083ff; background: rgba(112,47,151,0.26); border: 2px solid rgba(194,105,255,0.5); }
        .mw-brand-feature strong {
          display: block;
          color: #fff;
          font-size: clamp(13px, 1.05vw, 16px);
          line-height: 1.22;
        }
        .mw-brand-feature p {
          margin: 9px 0 0;
          color: rgba(255,255,255,0.78);
          font-size: clamp(12px, 0.95vw, 14px);
        }
        .mw-brand-quote {
          align-self: flex-start;
          margin: clamp(14px, 2vh, 22px) 0 0 72px;
          font-family: Georgia, "Times New Roman", serif;
          font-size: clamp(15px, 1.3vw, 19px);
          font-style: italic;
          font-weight: 700;
          color: rgba(255,255,255,0.94);
          text-shadow: 0 2px 12px rgba(0,0,0,0.48);
        }
        .mw-brand-quote span {
          color: #96e845;
          font-size: 42px;
          line-height: 0;
          vertical-align: -10px;
          margin-right: 8px;
        }
        .mw-auth-panel {
          position: relative;
          z-index: 1;
          height: min(835px, 100%);
          min-height: 0;
          align-self: center;
          padding: clamp(28px, 5.2vh, 54px) clamp(42px, 4.9vw, 74px) clamp(96px, 14vh, 152px);
          border-radius: 18px;
          text-align: center;
          color: #10233d;
          overflow: hidden;
          background: radial-gradient(circle at 20% 10%, rgba(125,205,91,0.16), transparent 23%), linear-gradient(145deg, rgba(255,255,255,0.95), rgba(235,248,255,0.94));
          border: 1px solid rgba(255,255,255,0.72);
          box-shadow: 0 30px 70px rgba(0,0,0,0.36);
        }
        .mw-auth-panel::before {
          content: "";
          position: absolute;
          top: -120px;
          right: -130px;
          width: 340px;
          height: 340px;
          border-radius: 999px;
          border: 1px solid rgba(105,142,156,0.12);
          box-shadow:
            -34px 34px 0 20px rgba(255,255,255,0),
            -34px 34px 0 21px rgba(105,142,156,0.1),
            -68px 68px 0 42px rgba(255,255,255,0),
            -68px 68px 0 43px rgba(105,142,156,0.08);
        }
        .mw-auth-card-logo {
          position: relative;
          width: clamp(76px, 11vh, 118px);
          height: clamp(76px, 11vh, 118px);
          display: grid;
          place-items: center;
          margin: 0 auto clamp(14px, 2.3vh, 24px);
          border-radius: 999px;
          background: rgba(209,244,232,0.82);
          box-shadow: inset 0 0 0 2px rgba(5,102,67,0.12), 0 12px 24px rgba(0,70,58,0.12);
        }
        .mw-auth-card-logo svg {
          width: 80%;
          height: 80%;
          border-radius: 999px;
          box-shadow: 0 0 0 7px rgba(8,96,61,0.08);
        }
        .mw-auth-panel h2 {
          position: relative;
          margin: 0;
          font-size: clamp(25px, 3.1vh, 32px);
          font-weight: 800;
          letter-spacing: 0;
          color: #14243d;
        }
        .mw-auth-accent {
          position: relative;
          display: block;
          width: 58px;
          height: 5px;
          margin: clamp(10px, 1.9vh, 18px) auto clamp(16px, 2.8vh, 28px);
          border-radius: 999px;
          background: linear-gradient(90deg, #5ec849, #12a2c7);
        }
        .mw-auth-panel-copy {
          position: relative;
          margin: 0 0 clamp(20px, 4vh, 42px);
          color: #4b596b;
          font-size: clamp(14px, 1.7vh, 17px);
          line-height: 1.45;
          font-weight: 500;
        }
        .mw-auth-security {
          position: relative;
          z-index: 2;
          width: min(320px, 100%);
          margin: clamp(16px, 2.7vh, 28px) auto 0;
          display: grid;
          grid-template-columns: 44px 1fr;
          gap: 14px;
          align-items: center;
          text-align: left;
          padding: clamp(11px, 1.7vh, 16px) 22px;
          border-radius: 16px;
          border: 1px solid rgba(129,169,187,0.28);
          background: rgba(239,249,255,0.72);
        }
        .mw-auth-security span {
          width: 36px;
          height: 36px;
          display: grid;
          place-items: center;
          color: #3dbb64;
        }
        .mw-auth-security strong {
          display: block;
          color: #21304a;
          font-size: 14px;
          line-height: 1.2;
        }
        .mw-auth-security p {
          margin: 5px 0 0;
          color: #506174;
          font-size: 14px;
        }
        .mw-auth-footer-art {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          width: 100%;
          height: clamp(88px, 12.2vh, 126px);
          object-fit: cover;
          object-position: center bottom;
          pointer-events: none;
        }
        .mw-auth-secure-note {
          position: absolute;
          left: 50%;
          bottom: 28px;
          transform: translateX(150px) scale(0.75);
          transform-origin: center center;
          display: inline-flex;
          gap: 10px;
          align-items: center;
          color: rgba(255,255,255,0.84);
          font-size: 14px;
        }
        .mw-auth-secure-note svg {
          color: #9be445;
        }
        @media (max-width: 1180px) {
          .mw-auth-shell {
            grid-template-columns: 1fr;
            gap: 32px;
            padding: 46px 30px 76px;
          }
          .mw-auth-brand {
            padding-top: 0;
          }
          .mw-brand-features {
            margin-top: 42px;
          }
          .mw-brand-quote {
            align-self: center;
            margin-left: 0;
          }
          .mw-auth-panel {
            width: min(590px, 100%);
            justify-self: center;
          }
          .mw-auth-secure-note {
            transform: translateX(-50%) scale(0.75);
          }
        }
        @media (max-width: 700px) {
          .mw-auth-page {
            box-sizing: border-box;
            height: 100dvh;
            min-height: 100dvh;
            padding: 0;
            overflow-y: auto;
            overflow-x: hidden;
            place-items: center;
            background-position: center;
          }
          .mw-auth-page *,
          .mw-auth-page *::before,
          .mw-auth-page *::after {
            box-sizing: border-box;
          }
          .mw-auth-research-badge {
            position: fixed;
            top: 14px;
            right: 14px;
            min-height: 32px;
            padding: 7px 10px;
            font-size: 11px;
            max-width: calc(100vw - 28px);
          }
          .mw-auth-shell {
            width: min(100vw, 430px);
            height: auto;
            min-height: 100dvh;
            display: flex;
            flex-direction: column;
            justify-content: center;
            gap: 12px;
            padding: 82px 16px 18px;
            border-radius: 0;
            border: 0;
            box-shadow: none;
            transform: none;
          }
          .mw-auth-brand {
            height: auto;
            min-height: 0;
            padding-top: 0;
          }
          .mw-brand-logo {
            width: 44px;
            height: 44px;
            margin-bottom: 5px;
          }
          .mw-brand-title {
            flex-wrap: nowrap;
            gap: 8px;
            font-size: clamp(34px, 9.4vw, 40px);
          }
          .mw-brand-subtitle {
            width: min(310px, 100%);
            margin-top: 10px;
            font-size: 12px;
            line-height: 1.25;
          }
          .mw-brand-rule {
            width: min(230px, 72%);
            margin: 10px auto 10px;
            gap: 12px;
          }
          .mw-brand-copy {
            display: none;
          }
          .mw-learn-more-button {
            width: 178px;
            height: 41px;
            grid-template-columns: 1fr 34px;
            padding: 4px 5px 4px 18px;
            margin-bottom: 0;
            font-size: 12px;
          }
          .mw-learn-more-arrow {
            width: 31px;
            height: 31px;
          }
          .mw-brand-features {
            display: none;
          }
          .mw-brand-quote {
            display: none;
          }
          .mw-auth-panel {
            width: 100%;
            height: auto;
            min-height: 0;
            padding: 26px 18px 74px;
            border-radius: 14px;
            box-shadow: 0 18px 46px rgba(0,0,0,0.34);
          }
          .mw-auth-card-logo {
            width: 64px;
            height: 64px;
            margin-bottom: 10px;
          }
          .mw-auth-panel h2 {
            font-size: 24px;
          }
          .mw-auth-accent {
            width: 48px;
            height: 4px;
            margin: 10px auto 14px;
          }
          .mw-auth-panel-copy {
            margin-bottom: 16px;
            font-size: 13px;
            line-height: 1.35;
          }
          .mw-auth-security {
            width: 100%;
            grid-template-columns: 34px 1fr;
            gap: 10px;
            margin-top: 14px;
            padding: 10px 14px;
            border-radius: 12px;
          }
          .mw-auth-security span {
            width: 30px;
            height: 30px;
          }
          .mw-auth-security strong,
          .mw-auth-security p {
            font-size: 12px;
          }
          .mw-auth-footer-art {
            height: 62px;
          }
          .mw-auth-secure-note {
            position: fixed;
            bottom: 10px;
            width: max-content;
            max-width: calc(100% - 24px);
            justify-content: center;
            font-size: 11px;
            transform: translateX(-50%);
          }
        }
      `}</style>
    </div>
  );

  // RENDER - Main App
  // -------------------------------------------------------------------------
  return (
    <div style={{
      display:'flex',
      height:isMobileAppMode ? '100dvh' : '100vh',
      width:'100vw',
      overflow:'hidden',
      boxSizing:'border-box',
      fontFamily:'-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
      color: darkMode ? '#f1f5f9' : '#1e293b',
    }}>
      {/* -- Connection banner ------------------------------------------- */}
      {connectionStatus !== 'connected' && (
        <div style={{
          position:'fixed', top:0, left:0, right:0, padding:'8px',
          backgroundColor: connectionStatus === 'checking' ? '#f59e0b' : '#ef4444',
          color:'#fff', textAlign:'center', fontSize:'14px', fontWeight:'500', zIndex:1000,
        }}>
          {connectionStatus === 'checking'
            ? '🔄 Connecting to research backend...'
            : `❌ Backend disconnected - ensure Flask is running on ${API_URL}`}
        </div>
      )}

      {isMobileAppMode && sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position:'fixed',
            inset:0,
            zIndex:40,
            backgroundColor:'rgba(15, 23, 42, 0.52)',
            marginTop:topOffset,
          }}
        />
      )}

      {/* -- Sidebar toggle ---------------------------------------------- */}
      <div onClick={() => setSidebarOpen(!sidebarOpen)} style={{
        position:isMobileAppMode ? 'fixed' : 'absolute',
        top:isMobileAppMode ? '10px' : '8px',
        left:isMobileAppMode
          ? (sidebarOpen ? 'calc(min(320px, 86vw) - 48px)' : '12px')
          : (sidebarOpen ? '290px' : '16px'),
        zIndex:isMobileAppMode ? 90 : 50,
        width:'38px',
        height:'34px',
        borderRadius:'10px',
        background:darkMode ? 'rgba(15, 23, 42, 0.42)' : 'rgba(255, 255, 255, 0.62)',
        border:`1px solid ${darkMode ? 'rgba(226, 232, 240, 0.24)' : 'rgba(15, 40, 32, 0.14)'}`,
        boxShadow:darkMode ? '0 12px 28px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.18)' : '0 10px 22px rgba(15,40,32,0.12), inset 0 1px 0 rgba(255,255,255,0.78)',
        backdropFilter:'blur(10px) saturate(1.18)',
        WebkitBackdropFilter:'blur(10px) saturate(1.18)',
        display:'flex',
        alignItems:'center',
        justifyContent:'center',
        padding:0,
        cursor:'pointer', transition:'left 0.3s ease, transform 0.2s ease, box-shadow 0.2s ease', userSelect:'none',
        color: darkMode ? '#fff' : '#000',
        marginTop:topOffset,
      }}>
        {sidebarOpen
          ? <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="11 17 6 12 11 7"/><polyline points="18 17 13 12 18 7"/></svg>
          : <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="13 17 18 12 13 7"/><polyline points="6 17 11 12 6 7"/></svg>
        }
      </div>

      {/* -- Sidebar ----------------------------------------------------- */}
      {sidebarOpen && (
        <div style={{
          width:isMobileAppMode ? 'min(320px, 86vw)' : '300px',
          backgroundColor: darkMode ? '#1e293b' : '#f0fdf4',
          borderRight:`1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
          padding:isMobileAppMode ? '58px 14px 18px' : '24px 16px',
          display:'flex', flexDirection:'column', gap:'16px',
          overflowY:'auto', flexShrink:0,
          marginTop:topOffset,
          ...(isMobileAppMode ? {
            position:'fixed',
            top:0,
            bottom:0,
            left:0,
            zIndex:80,
            boxShadow:'22px 0 46px rgba(0, 0, 0, 0.34)',
          } : {}),
        }}>
          {/* Profile */}
          <div style={{
            backgroundColor:darkMode ? '#070f18' : '#fbfffb',
            border:`1px solid ${darkMode ? 'rgba(143, 183, 164, 0.42)' : '#d8e2dc'}`,
            borderRadius:'12px',
            boxShadow:darkMode ? '0 10px 24px rgba(0, 0, 0, 0.28)' : '0 10px 20px rgba(15, 40, 32, 0.08)',
            overflow:'hidden',
            color:darkMode ? '#f8fafc' : '#1f2933',
          }}>
            <div style={{
              display:'flex',
              flexDirection:'column',
              alignItems:'center',
              justifyContent:'center',
              minHeight:'138px',
              padding:'16px 12px 14px',
              backgroundColor:darkMode ? '#0b1420' : '#fbfffb',
            }}>
              {userAvatarUrl && !avatarLoadFailed ? (
                <img
                  src={userAvatarUrl}
                  alt=""
                  aria-hidden="true"
                  onError={() => setAvatarLoadFailed(true)}
                  style={{ width:'58px', height:'58px', borderRadius:'50%', objectFit:'cover', flexShrink:0 }}
                />
              ) : (
                <div style={{
                  width:'58px',
                  height:'58px',
                  borderRadius:'50%',
                  backgroundColor:darkMode ? 'rgba(255,255,255,0.08)' : '#333847',
                  color:'#f8fafc',
                  display:'flex',
                  alignItems:'center',
                  justifyContent:'center',
                  flexShrink:0,
                  border:`1px solid ${darkMode ? 'rgba(255,255,255,0.10)' : 'rgba(31,41,55,0.08)'}`,
                  boxShadow:darkMode ? '0 12px 28px rgba(0, 0, 0, 0.24)' : '0 10px 24px rgba(31, 41, 55, 0.08)',
                }}>
                  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3.5" y="5.5" width="17" height="13" rx="2.4" />
                    <path d="M4.5 7.2 12 12.8l7.5-5.6" />
                  </svg>
                </div>
              )}
              <div style={{ minWidth:0, textAlign:'center', marginTop:'9px' }}>
                <div style={{ fontSize:'22px', fontWeight:'800', lineHeight:'1.1', color:darkMode ? '#f8fafc' : '#1f2937' }}>
                  {user?.name || 'Guest'}
                </div>
                <div style={{ fontSize:'15px', fontWeight:'500', color:darkMode ? '#8fd0ad' : '#2f8f6d', marginTop:'5px' }}>
                  {user?.email || 'Sign in'}
                </div>
              </div>
            </div>

            <div style={{
              borderTop:`1px solid ${darkMode ? 'rgba(143, 183, 164, 0.22)' : '#d8e2dc'}`,
              padding:'12px 10px 12px',
              backgroundColor:darkMode ? '#07101a' : '#fbfffb',
              display:'grid',
              gap:'8px',
            }}>
              {[
                {
                  label:'Documentation',
                  onClick:() => setActiveInfoPopup('documentation'),
                  icon:(
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <path d="M14 2v6h6" />
                      <path d="M8 13h8M8 17h8M8 9h3" />
                    </svg>
                  ),
                },
                {
                  label:'About Marsh Warden',
                  onClick:() => setActiveInfoPopup('about'),
                  icon:(
                    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 11v5" />
                      <path d="M12 8h.01" />
                    </svg>
                  ),
                },
              ].map(item => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  style={{
                    width:'100%',
                    minHeight:'44px',
                    borderRadius:'9px',
                    border:`1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#e0e7e2'}`,
                    backgroundColor:darkMode ? '#0b1420' : '#ffffff',
                    boxShadow:darkMode ? '0 8px 18px rgba(0, 0, 0, 0.22)' : '0 7px 16px rgba(15, 40, 32, 0.10)',
                    color:darkMode ? '#f8fafc' : '#0f513d',
                    display:'grid',
                    gridTemplateColumns:'26px 1fr 20px',
                    alignItems:'center',
                    gap:'10px',
                    padding:'0 12px',
                    fontSize:'13px',
                    fontWeight:'800',
                    cursor:'pointer',
                    textAlign:'left',
                  }}
                >
                  <span style={{ color:darkMode ? '#8fd0ad' : '#0f6b50', display:'inline-flex' }}>{item.icon}</span>
                  <span>{item.label}</span>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={darkMode ? '#8fd0ad' : '#0f6b50'} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M7 17 17 7" />
                    <path d="M8 7h9v9" />
                  </svg>
                </button>
              ))}
            </div>
          </div>

          {/* Sidebar tools */}
          <div style={{
            padding:'4px 0 14px',
            borderBottom:`1px solid ${darkMode ? '#263445' : '#d9f5e6'}`,
          }}>
            {[
              {
                label:'New Conversation',
                onClick:handleNewChat,
                icon:(
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 8v8M8 12h8" />
                  </svg>
                ),
              },
              {
                label:'Clear Conversation',
                onClick:handleClearChat,
                icon:(
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 6h18" />
                    <path d="M8 6V4h8v2" />
                    <path d="M6 6l1 14h10l1-14" />
                    <path d="M10 11v5M14 11v5" />
                  </svg>
                ),
              },
              {
                label:'Export Chat',
                onClick:handleExportChatAsPdf,
                icon:(
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <path d="M14 2v6h6" />
                    <path d="M12 18v-6" />
                    <path d="M9 15l3 3 3-3" />
                  </svg>
                ),
              },
              {
                label:'Sign Out',
                onClick:() => { logoutUser(); setUser(null); },
                icon:(
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10 17l5-5-5-5" />
                    <path d="M15 12H3" />
                    <path d="M21 19V5a2 2 0 0 0-2-2h-5" />
                  </svg>
                ),
              },
            ].map(item => (
              <button key={item.label} onClick={item.onClick} style={{
                width:'100%',
                height:'34px',
                padding:'0 2px',
                border:'none',
                background:'transparent',
                color:darkMode ? '#d7dee8' : '#1f3f33',
                display:'flex',
                alignItems:'center',
                gap:'10px',
                fontSize:'13px',
                fontWeight:'600',
                cursor:'pointer',
                textAlign:'left',
              }}>
                <span style={{
                  width:'18px',
                  height:'18px',
                  display:'inline-flex',
                  alignItems:'center',
                  justifyContent:'center',
                  color:darkMode ? '#aab5c4' : '#3f7d63',
                  flexShrink:0,
                }}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          {/* Preferences */}
          <div style={{
            padding:'0 0 12px',
            borderBottom:`1px solid ${darkMode ? '#263445' : '#d9f5e6'}`,
          }}>
            <div style={{
              fontSize:'10px',
              lineHeight:'1',
              fontWeight:'800',
              color:darkMode ? '#667286' : '#5d7f6c',
              textTransform:'uppercase',
              letterSpacing:'0.08em',
              marginBottom:'8px',
            }}>Preferences</div>
            <div style={{
              height:'34px',
              display:'flex',
              alignItems:'center',
              justifyContent:'space-between',
              color:darkMode ? '#d7dee8' : '#1f3f33',
              fontSize:'13px',
              fontWeight:'600',
            }}>
              <span>Theme</span>
              <button
                type="button"
                aria-label="Toggle theme"
                onClick={() => setDarkMode(!darkMode)}
                style={{
                  position:'relative',
                  width:'58px',
                  height:'28px',
                  borderRadius:'9px',
                  border:`1px solid ${darkMode ? '#314257' : '#b8dec9'}`,
                  backgroundColor:darkMode ? '#172332' : '#ecfdf5',
                  cursor:'pointer',
                  padding:0,
                  overflow:'hidden',
                }}
              >
                <span style={{
                  position:'absolute',
                  top:'3px',
                  left:darkMode ? '4px' : '30px',
                  width:'22px',
                  height:'22px',
                  borderRadius:'7px',
                  backgroundColor:C.uiGreenDark,
                  display:'flex',
                  alignItems:'center',
                  justifyContent:'center',
                  color:'#fff',
                  transition:'left 0.22s ease',
                }}>
                  {darkMode ? (
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M21 14.6A8.7 8.7 0 0 1 9.4 3a7.7 7.7 0 1 0 11.6 11.6Z" />
                    </svg>
                  ) : (
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                    </svg>
                  )}
                </span>
                <span style={{
                  position:'absolute',
                  top:'7px',
                  right:'9px',
                  color:darkMode ? '#8f9caf' : '#ca8a04',
                  opacity:darkMode ? 0.75 : 0,
                  transition:'opacity 0.22s ease',
                }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                  </svg>
                </span>
                <span style={{
                  position:'absolute',
                  top:'7px',
                  left:'9px',
                  color:'#7a8799',
                  opacity:darkMode ? 0 : 0.8,
                  transition:'opacity 0.22s ease',
                }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M21 14.6A8.7 8.7 0 0 1 9.4 3a7.7 7.7 0 1 0 11.6 11.6Z" />
                  </svg>
                </span>
              </button>
            </div>
          </div>

        </div>
      )}

      {/* -- Main chat area ---------------------------------------------- */}
      {activeInfoPopup && (
        <div
          onClick={() => setActiveInfoPopup(null)}
          style={{
            position:'fixed',
            inset:0,
            zIndex:80,
            backgroundColor:'rgba(15, 23, 42, 0.58)',
            display:'flex',
            alignItems:'center',
            justifyContent:'center',
            padding:'24px',
          }}
        >
          <div
            onClick={event => event.stopPropagation()}
            style={{
              width:'min(640px, 100%)',
              maxHeight:'82vh',
              overflowY:'auto',
              borderRadius:'14px',
              backgroundColor:darkMode ? '#111827' : '#ffffff',
              border:`1px solid ${darkMode ? '#334155' : '#dbe7df'}`,
              boxShadow:'0 28px 70px rgba(0, 0, 0, 0.32)',
              color:darkMode ? '#e5e7eb' : '#1f2933',
              padding:'22px',
            }}
          >
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'16px', marginBottom:'16px' }}>
              <h2 style={{ margin:0, fontSize:'20px', fontWeight:'800', color:darkMode ? '#f8fafc' : '#163428' }}>
                {activeInfoPopup === 'documentation' ? 'Marsh Warden Fast Adaptive Mode' : 'About Marsh Warden'}
              </h2>
              <button
                type="button"
                onClick={() => setActiveInfoPopup(null)}
                aria-label="Close popup"
                style={{
                  width:'32px',
                  height:'32px',
                  borderRadius:'8px',
                  border:`1px solid ${darkMode ? '#334155' : '#d8e5dd'}`,
                  backgroundColor:darkMode ? '#0f172a' : '#f8fbf8',
                  color:darkMode ? '#f8fafc' : '#254538',
                  cursor:'pointer',
                  fontSize:'18px',
                  lineHeight:'1',
                }}
              >
                x
              </button>
            </div>

            {activeInfoPopup === 'documentation' ? (
              <div style={{ fontSize:'14px', lineHeight:'1.6' }}>
                <p style={{ margin:'0 0 16px' }}>
                  The chatbot always uses fast retrieval. It gives short answers for direct questions and fuller answers when your prompt asks for detail.
                </p>
                <h3 style={{ margin:'18px 0 8px', fontSize:'15px', fontWeight:'800' }}>Prompting Guide</h3>
                <p style={{ margin:'0 0 14px' }}>
                  Use prompt starters such as what are, how many, describe, informative, list, compare, and steps to control answer structure.
                </p>
                <h3 style={{ margin:'18px 0 8px', fontSize:'15px', fontWeight:'800' }}>Prompt starters:</h3>
                <div style={{ display:'grid', gap:'6px', marginBottom:'16px' }}>
                  <div><strong>what are</strong> - descriptive lists and explanations</div>
                  <div><strong>how many</strong> - counts, totals, and categories</div>
                  <div><strong>describe</strong> - context-rich explanations</div>
                  <div><strong>informative</strong> - detailed answers with headings</div>
                  <div><strong>list</strong> - concise bullet points</div>
                  <div><strong>compare</strong> - table-style comparisons</div>
                  <div><strong>steps</strong> - workflows and procedures</div>
                </div>
                <h3 style={{ margin:'18px 0 8px', fontSize:'15px', fontWeight:'800' }}>Example prompts:</h3>
                <div style={{ display:'grid', gap:'8px', marginBottom:'16px' }}>
                  <div>What are the rules for sanctuary, national park, and strict nature reserve categories?</div>
                  <div>How many protected area categories are mentioned in the documents?</div>
                  <div>Describe the main threats to Sri Lankan wetlands and list the policy responses.</div>
                  <div>Compare national parks and sanctuaries in a table with citations.</div>
                  <div>What are the steps for preparing a wetland management plan?</div>
                </div>
                <p style={{ margin:0 }}>
                  For best results, include exact document names, policy names, years, sections, locations, or agencies when you know them.
                </p>
              </div>
            ) : (
              <div style={{ fontSize:'14px', lineHeight:'1.6' }}>
                <p style={{ margin:'0 0 16px' }}>
                  Marsh Warden is a specialized AI expert developed to support wetland conservation and environmental policy analysis.
                </p>
                <h3 style={{ margin:'18px 0 8px', fontSize:'15px', fontWeight:'800' }}>Purpose:</h3>
                <div style={{ display:'grid', gap:'6px', marginBottom:'16px' }}>
                  <div>Wetland conservation, restoration, and sustainable management</div>
                  <div>Environmental policy analysis and implementation</div>
                  <div>Nature-based solutions and ecosystem services</div>
                  <div>Regulatory frameworks and compliance</div>
                </div>
                <h3 style={{ margin:'18px 0 8px', fontSize:'15px', fontWeight:'800' }}>Target Users:</h3>
                <div style={{ display:'grid', gap:'6px' }}>
                  <div>Environmental policymakers</div>
                  <div>Conservation professionals</div>
                  <div>Regulatory compliance officers</div>
                  <div>Environmental researchers</div>
                  <div>Sustainable development partners</div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div style={{
        flex:1,
        display:'flex',
        flexDirection:'column',
        overflowY:'auto',
        overflowX:'hidden',
        minWidth:0,
        height:'100%',
        boxSizing:'border-box',
        marginTop:topOffset,
      }}>
        {/* Header banner */}
        <header style={{
          position:'relative',
          height:isMobileAppMode ? '220px' : '250px',
          display:'flex', flexDirection:'column',
          alignItems:'center', justifyContent:'flex-start',
          paddingTop:isMobileAppMode ? '38px' : '48px',
          color:'#fff', flexShrink:0, overflow:'hidden',
          transition:'transform 0.28s ease, box-shadow 0.28s ease, filter 0.28s ease',
          boxShadow:'none',
        }}>
          {headerSlides.map((slide, index) => (
            <div
              key={slide}
              style={{
                position:'absolute',
                inset:0,
                zIndex:0,
                background:`url(${slide}) center/cover no-repeat`,
                opacity:index === activeHeaderSlide ? 1 : 0,
                transition:'opacity 2.6s ease-in-out',
              }}
            />
          ))}
          <div style={{
            position:'absolute', top:0, left:0, right:0, height:'100%', zIndex:1,
            display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
            background:'rgba(0,0,0,0.28)',
          }} />
          <div style={{
            position:'absolute',
            top:isMobileAppMode ? '12px' : '20px',
            right:isMobileAppMode ? '12px' : '30px',
            display:'flex', alignItems:'center', gap:'8px',
            background:'rgba(255,255,255,0)',
            backdropFilter:'blur(1.5px)',
            WebkitBackdropFilter:'blur(1.5px)',
            padding:isMobileAppMode ? '7px 10px' : '8px 14px',
            borderRadius:'20px',
            fontSize:isMobileAppMode ? '11px' : '12px',
            fontWeight:'700',
            zIndex:12,
            border:'1px solid rgba(255,255,255,0.58)',
            boxShadow:'0 12px 28px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.65), inset 0 -1px 0 rgba(255,255,255,0.18)',
            transition:'transform 0.28s ease, box-shadow 0.28s ease, opacity 0.28s ease',
          }}>
            <span aria-hidden="true" style={{ fontSize:'14px', lineHeight:1 }}>🌎</span>
            <span>Powered by IWMI Research</span>
          </div>
          <div style={{
            position:'relative', zIndex:10, height:'100%', width:'100%',
            display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
            padding:isMobileAppMode ? '0 14px 58px' : '0 20px 88px',
          }}>
            <div className="mw-hero-title-card" style={{
              maxWidth:isMobileAppMode ? 'min(370px, calc(100vw - 34px))' : '520px',
              width:isMobileAppMode ? '100%' : 'auto',
              boxSizing:'border-box',
              padding:isMobileAppMode ? '15px 16px' : '18px 22px',
              borderRadius:'16px',
              background:'linear-gradient(135deg, rgba(255,255,255,0.20), rgba(255,255,255,0.04) 42%, rgba(75,222,128,0.18))',
              border:'1px solid rgba(255,255,255,0.58)',
              boxShadow:'0 24px 56px rgba(0,0,0,0.30), 0 0 34px rgba(125, 220, 62, 0.26), inset 0 1px 0 rgba(255,255,255,0.82), inset 0 -1px 0 rgba(255,255,255,0.20)',
              backdropFilter:'blur(3px) saturate(1.18)',
              WebkitBackdropFilter:'blur(3px) saturate(1.18)',
              transformStyle:'preserve-3d',
              overflow:'hidden',
            }}>
              <h1 className="mw-hero-title" style={{ fontSize:isMobileAppMode ? '25px' : '34px', fontWeight:'800', margin:'0 0 8px', textAlign:'center', transition:'transform 0.32s ease, opacity 0.32s ease' }}>Marsh Warden</h1>
              <p className="mw-hero-subtitle" style={{ fontSize:isMobileAppMode ? '12px' : '14px', opacity:0.95, margin:0, textAlign:'center', transition:'transform 0.32s ease, opacity 0.32s ease' }}>
                Wetland Information &amp; Conservation Policy Assistant - Sri Lanka
              </p>
            </div>
          </div>
        </header>

        {/* Messages */}
        <div style={{
          padding:isMobileAppMode ? '16px 10px 12px' : '24px 32px',
          display:'flex', flexDirection:'column', alignItems:'center',
          boxSizing:'border-box',
          backgroundColor: darkMode ? '#111827' : '#f8fafc',
        }}>
          <div style={{
            width:'100%',
            maxWidth:'800px',
            boxSizing:'border-box',
            marginBottom:isMobileAppMode ? '12px' : '16px',
            padding:isMobileAppMode ? '12px' : '12px',
            borderRadius:'12px',
            backgroundColor: darkMode ? '#0f172a' : '#ffffff',
            border:`1px solid ${darkMode ? '#334155' : '#dbeafe'}`,
            display:'flex',
            flexDirection:isMobileAppMode ? 'column' : 'row',
            alignItems:isMobileAppMode ? 'stretch' : 'center',
            justifyContent:'space-between',
            gap:isMobileAppMode ? '10px' : '12px',
            flexWrap:'wrap',
          }}>
            <div style={{ width:isMobileAppMode ? '100%' : 'auto' }}>
              <div style={{
                fontSize:isMobileAppMode ? '11px' : '12px',
                fontWeight:'800',
                letterSpacing:'0.04em',
                color: darkMode ? '#cbd5e1' : '#334155',
                marginBottom:'3px',
              }}>
                RESPONSE MODE
              </div>
              <div style={{
                fontSize:isMobileAppMode ? '12px' : '13px',
                color: darkMode ? '#94a3b8' : '#64748b',
              }}>
                Fast retrieval is always used. Detailed prompts still receive fuller, structured answers.
              </div>
            </div>
            <div style={{
              display:'flex',
              gap:'8px',
              width:isMobileAppMode ? '100%' : 'auto',
              boxSizing:'border-box',
              backgroundColor: darkMode ? '#111827' : '#f1f5f9',
              padding:'4px',
              borderRadius:'12px',
              border:`1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
            }}>
              <div style={{
                minWidth:isMobileAppMode ? 0 : '148px',
                width:isMobileAppMode ? '100%' : 'auto',
                height:'34px',
                padding:'0 12px',
                borderRadius:'9px',
                backgroundColor:C.uiGreenDark,
                color:'#fff',
                fontWeight:'800',
                fontSize:isMobileAppMode ? '12px' : '13px',
                display:'flex',
                alignItems:'center',
                justifyContent:'center',
                whiteSpace:'nowrap',
              }}>
                Fast Adaptive
              </div>
            </div>
          </div>

          {/* Message limit warning */}
          {userCount >= 12 && (
            <div style={{
              width:'100%', maxWidth:'800px', backgroundColor:'#fffbeb',
              border:'1px solid #f59e0b', borderRadius:'8px', padding:'12px 16px',
              marginBottom:'16px', color:'#92400e', fontWeight:'500', textAlign:'center',
            }}>
              {userCount >= QUESTION_LIMIT
                ? `⚠️ You have reached the ${QUESTION_LIMIT}-question limit for this session.`
                : `💡 ${userCount}/${QUESTION_LIMIT} questions used. Consider starting a new chat soon.`}
              <button onClick={handleNewChat} style={{
                marginLeft:'12px', padding:'4px 12px', backgroundColor:'#92400e',
                color:'#fff', border:'none', borderRadius:'20px', cursor:'pointer',
                fontSize:'12px', fontWeight:'600',
              }}>New Chat</button>
            </div>
          )}

          {/* Empty chat intro card */}
          {messages.length === 0 && (
            <div style={{
              backgroundColor: darkMode ? '#0c4a6e' : '#e0f2fe',
              borderRadius:isMobileAppMode ? '0' : '12px',
              padding:isMobileAppMode ? '22px 14px 24px' : (showFullWelcome ? '24px' : '18px 20px'),
              width:'100%',
              maxWidth:'800px',
              boxSizing:'border-box',
              borderLeft:isMobileAppMode ? 'none' : '4px solid #38bdf8',
              marginTop:isMobileAppMode ? '20px' : '16px',
              color: darkMode ? '#f1f5f9' : '#1e293b',
            }}>
              {showFullWelcome ? (
                <>
                  <h3 style={{ margin:'0 0 12px', fontSize:isMobileAppMode ? '17px' : '17px', fontWeight:'700' }}>
                    🌿 Welcome to Marsh Warden
                  </h3>
                  <p style={{ margin:'0 0 12px', fontSize:isMobileAppMode ? '13px' : '14px', lineHeight:'1.45' }}>
                    I'm your AI-powered expert for Sri Lankan wetland conservation. Ask me about:
                  </p>
                  <ul style={{ margin:'0', paddingLeft:'18px', fontSize:isMobileAppMode ? '12px' : '13px', lineHeight:isMobileAppMode ? '1.7' : '1.75' }}>
                    <li>Wetland conservation strategies & restoration techniques</li>
                    <li>Environmental policy frameworks & regulatory compliance</li>
                    <li>Nature-based solutions & ecosystem services</li>
                    <li>Climate adaptation through wetland management</li>
                    <li>Biodiversity conservation policies & legislation</li>
                  </ul>
                </>
              ) : (
                <>
                  <h3 style={{ margin:'0 0 8px', fontSize:'16px', fontWeight:'800' }}>
                    Marsh Warden
                  </h3>
                  <p style={{ margin:0, fontSize:'14px', lineHeight:'1.55' }}>
                    A focused assistant for Sri Lankan wetland conservation, environmental policy, ecosystem services, and climate adaptation guidance.
                  </p>
                </>
              )}
            </div>
          )}

          {/* Message bubbles */}
          {messages.map(msg => (
            <div key={msg.id} style={{
              width:'100%', maxWidth:'800px', display:'flex', gap:isMobileAppMode ? '8px' : '12px',
              alignItems:'flex-start', marginTop:'16px',
              justifyContent: msg.isUser ? 'flex-end' : 'flex-start',
            }}>
              {!msg.isUser && (
                <div style={{
                  width:isMobileAppMode ? '30px' : '36px',
                  height:isMobileAppMode ? '30px' : '36px',
                  minWidth:isMobileAppMode ? '30px' : '36px',
                  borderRadius:'50%',
                  backgroundColor: C.primary, display:'flex', alignItems:'center',
                  justifyContent:'center', color:'#fff', fontSize:isMobileAppMode ? '14px' : '16px', flexShrink:0,
                }}>🌿</div>
              )}
              <div style={{ flex: msg.isUser ? '0 1 auto' : 1, minWidth:'100px', width: msg.isUser ? 'auto' : '100%' }}>
                <div style={{
                  padding:isMobileAppMode ? '11px 12px' : '12px 16px',
                  borderRadius:'12px',
                  backgroundColor: msg.isUser ? C.deepBlue : (darkMode ? '#374151' : '#fff'),
                  color: msg.isUser ? '#fff' : (darkMode ? '#e5e7eb' : '#111827'),
                  boxShadow: darkMode ? 'none' : '0 2px 8px rgba(0,0,0,0.08)',
                  border: msg.isUser ? 'none' : `1px solid ${darkMode ? '#374151' : '#e5e7eb'}`,
                  fontSize:isMobileAppMode ? '14px' : '15px', lineHeight:'1.5',
                }}>
                  {msg.isUser
                    ? msg.text
                    : msg.isThinking
                      ? (
                        <div style={{ display:'flex', alignItems:'center', gap:'8px' }}>
                          <div style={{
                            width:'8px', height:'8px', borderRadius:'50%',
                            backgroundColor: C.primary,
                            animation:'pulse 1.5s infinite ease-in-out',
                          }} />
                          <span style={{ fontStyle:'italic', opacity:0.8 }}>
                            {msg.loadingText || 'Researching...'}
                          </span>
                        </div>
                      )
                      : (
                        <>
                          {msg.mode && (
                            <div style={{
                              display:'inline-flex', alignItems:'center', gap:'4px',
                              marginBottom:'8px', padding:'2px 8px', borderRadius:'10px',
                              fontSize:'11px', fontWeight:'600',
                              backgroundColor: msg.mode === 'fast' ? 'rgba(26,117,159,0.15)' : 'rgba(24,78,119,0.15)',
                              color: msg.mode === 'fast' ? C.primary : C.deepBlue,
                              border:`1px solid ${msg.mode === 'fast' ? 'rgba(26,117,159,0.3)' : 'rgba(24,78,119,0.3)'}`,
                            }}>
                              Fast Adaptive Mode
                            </div>
                          )}
                          {renderFormattedText(msg.text, darkMode)}
                        </>
                      )
                  }
                </div>

                {!msg.isUser && !msg.isThinking && msg.text && (
                  <div style={{
                    marginTop:'8px',
                    display:'flex',
                    gap:'8px',
                    alignItems:'center',
                    flexWrap:'wrap',
                    fontSize:'12px',
                    color: darkMode ? '#9ca3af' : '#64748b',
                  }}>
                    <span>Helpful?</span>
                    <button
                      type="button"
                      onClick={() => submitFeedback(msg.id, 'up')}
                      style={{
                        padding:'4px 8px',
                        borderRadius:'6px',
                        border:`1px solid ${darkMode ? '#4b5563' : '#d1d5db'}`,
                        backgroundColor: feedbackDrafts[msg.id]?.submitted === 'up' ? C.uiGreen : 'transparent',
                        color: feedbackDrafts[msg.id]?.submitted === 'up' ? '#fff' : (darkMode ? '#d1d5db' : '#374151'),
                        cursor:'pointer',
                        fontSize:'12px',
                      }}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => submitFeedback(msg.id, 'down')}
                      style={{
                        padding:'4px 8px',
                        borderRadius:'6px',
                        border:`1px solid ${darkMode ? '#4b5563' : '#d1d5db'}`,
                        backgroundColor: feedbackDrafts[msg.id]?.submitted === 'down' ? '#b45309' : 'transparent',
                        color: feedbackDrafts[msg.id]?.submitted === 'down' ? '#fff' : (darkMode ? '#d1d5db' : '#374151'),
                        cursor:'pointer',
                        fontSize:'12px',
                      }}
                    >
                      No
                    </button>
                    <input
                      type="text"
                      value={feedbackDrafts[msg.id]?.comment || ''}
                      onChange={e => setFeedbackDrafts(prev => ({
                        ...prev,
                        [msg.id]: { ...(prev[msg.id] || {}), comment: e.target.value },
                      }))}
                      placeholder="Optional comment"
                      style={{
                        flex:'1 1 180px',
                        minWidth:'160px',
                        maxWidth:'320px',
                        height:'28px',
                        padding:'0 8px',
                        borderRadius:'6px',
                        border:`1px solid ${darkMode ? '#4b5563' : '#d1d5db'}`,
                        backgroundColor: darkMode ? '#111827' : '#fff',
                        color: darkMode ? '#e5e7eb' : '#111827',
                      }}
                    />
                    {feedbackDrafts[msg.id]?.submitted && (
                      <span style={{ color:C.uiGreen }}>Saved</span>
                    )}
                  </div>
                )}
              </div>
              {msg.isUser && (
                <div style={{
                  width:isMobileAppMode ? '30px' : '36px',
                  height:isMobileAppMode ? '30px' : '36px',
                  minWidth:isMobileAppMode ? '30px' : '36px',
                  borderRadius:'50%',
                  backgroundColor: C.deepBlue, display:'flex', alignItems:'center',
                  justifyContent:'center', color:'#fff', fontSize:isMobileAppMode ? '14px' : '16px', flexShrink:0,
                }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" style={{display:'block'}}>
                    <path d="M12 12c2.761 0 5-2.239 5-5s-2.239-5-5-5-5 2.239-5 5 2.239 5 5 5z" fill="currentColor" />
                    <path d="M3 20c0-3.866 3.134-7 7-7h4c3.866 0 7 3.134 7 7v1H3v-1z" fill="currentColor" />
                  </svg>
                </div>
              )}
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Input area */}
        <div style={{
          position:'sticky', bottom:0, zIndex:20,
          marginTop:isMobileAppMode ? 'auto' : 0,
          padding:isMobileAppMode ? '12px 10px 12px' : '16px 32px 24px',
          display:'flex', flexDirection:'column', alignItems:'center',
          boxSizing:'border-box',
          background: darkMode
            ? 'linear-gradient(to top, rgba(15,23,42,0.98), rgba(15,23,42,0.88), rgba(15,23,42,0))'
            : 'linear-gradient(to top, rgba(248,250,252,0.98), rgba(248,250,252,0.9), rgba(248,250,252,0))',
        }}>
          <div style={{ fontSize:isMobileAppMode ? '10px' : '12px', color:'#64748b', marginBottom:isMobileAppMode ? '8px' : '10px', textAlign:'center', lineHeight:'1.3' }}>
            🌿 Marsh Warden — Evidence-Based Wetland Conservation Decisions
          </div>
          <div style={{
            width:'100%',
            maxWidth:'800px',
            boxSizing:'border-box',
            backgroundColor: darkMode ? '#1e293b' : '#fff',
            borderRadius:isMobileAppMode ? '22px' : '24px',
            display:'flex',
            alignItems:'center',
            padding:isMobileAppMode ? '7px 8px 7px 12px' : '8px 16px',
            gap:isMobileAppMode ? '6px' : '8px',
            flexWrap:'nowrap',
            boxShadow:'0 10px 25px -5px rgba(0,0,0,0.1)', border:`1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
          }}>
            <textarea
              ref={inputRef}
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading || userCount >= QUESTION_LIMIT}
              rows={1}
              placeholder={userCount >= QUESTION_LIMIT ? 'Message limit reached. Start a new chat.' : 'Ask about wetland conservation, policy, ecosystems...'}
              style={{
                flex:'1 1 auto',
                minWidth:0,
                border:'none', outline:'none', resize:'none', padding:'10px 0',
                fontSize:isMobileAppMode ? '14px' : '15px', background:'transparent',
                color: darkMode ? '#f1f5f9' : '#1e293b',
                fontFamily:'inherit', lineHeight:'1.5',
              }}
            />
            {/* Send */}
            <button onClick={handleSendMessage}
              disabled={!inputText.trim() || isLoading || userCount >= QUESTION_LIMIT}
              style={{
                width:isMobileAppMode ? '38px' : '40px',
                height:isMobileAppMode ? '38px' : '40px',
                borderRadius:'50%', border:'none',
                marginLeft:0, cursor:'pointer', display:'flex', alignItems:'center',
                justifyContent:'center', flexShrink:0, transition:'background-color 0.2s',
                backgroundColor: (!inputText.trim() || isLoading || userCount >= QUESTION_LIMIT) ? 'rgba(63,165,127,0.45)' : C.uiGreen,
                color:'#fff',
              }}>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" style={{ width:'18px', height:'18px' }}>
                <path d="M3.478 2.404a.75.75 0 00-.926.941l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.404z"/>
              </svg>
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes headerReveal {
          0% { opacity:0; transform:translateY(18px) scale(0.985); }
          100% { opacity:1; transform:translateY(0) scale(1); }
        }
        @keyframes headerShadeFlow {
          0% { box-shadow:0 18px 36px rgba(47,143,109,0.18); filter:brightness(1); }
          50% { box-shadow:0 24px 48px rgba(47,143,109,0.28); filter:brightness(1.03); }
          100% { box-shadow:0 18px 36px rgba(47,143,109,0.18); filter:brightness(1); }
        }
        @keyframes mwHeroTitleCard3d {
          0%, 100% {
            transform:perspective(780px) rotateX(0deg) rotateY(-2deg) translateY(0) scale(1);
            box-shadow:0 24px 56px rgba(0,0,0,0.30), 0 0 34px rgba(125,220,62,0.26), inset 0 1px 0 rgba(255,255,255,0.82), inset 0 -1px 0 rgba(255,255,255,0.20);
            filter:brightness(1.06) saturate(1.08);
          }
          50% {
            transform:perspective(780px) rotateX(2.6deg) rotateY(2deg) translateY(-4px) scale(1.015);
            box-shadow:0 30px 64px rgba(0,0,0,0.34), 0 0 46px rgba(190,255,118,0.38), 0 0 18px rgba(56,189,248,0.18), inset 0 1px 0 rgba(255,255,255,0.92), inset 0 -1px 0 rgba(255,255,255,0.26);
            filter:brightness(1.16) saturate(1.14);
          }
        }
        @keyframes mwHeroTitleShine {
          0% { transform:translateX(-140%) skewX(-18deg); opacity:0; }
          26% { opacity:0.54; }
          64% { opacity:0.24; }
          100% { transform:translateX(170%) skewX(-18deg); opacity:0; }
        }
        @keyframes mwHeroTextGlow {
          0%, 100% { text-shadow:0 2px 12px rgba(0,0,0,0.34), 0 0 16px rgba(185,255,109,0.26); }
          50% { text-shadow:0 3px 16px rgba(0,0,0,0.42), 0 0 28px rgba(205,255,135,0.58); }
        }
        @keyframes buttonShadeFlow {
          0% { box-shadow:0 6px 14px rgba(47,143,109,0.10); filter:brightness(1); }
          50% { box-shadow:0 10px 22px rgba(47,143,109,0.18); filter:brightness(1.04); }
          100% { box-shadow:0 6px 14px rgba(47,143,109,0.10); filter:brightness(1); }
        }
        @keyframes researchBadgeShade {
          0% { background-position:0% 50%; box-shadow:0 8px 20px rgba(31,120,92,0.22); filter:brightness(1); }
          50% { background-position:100% 50%; box-shadow:0 10px 24px rgba(54,180,132,0.34); filter:brightness(1.06); }
          100% { background-position:0% 50%; box-shadow:0 8px 20px rgba(31,120,92,0.22); filter:brightness(1); }
        }
        @keyframes pulse {
          0%   { transform:scale(0.8); opacity:0.5; }
          50%  { transform:scale(1.2); opacity:1; }
          100% { transform:scale(0.8); opacity:0.5; }
        }
        .mw-hero-title-card {
          position:relative;
          animation:headerReveal 620ms ease-out, mwHeroTitleCard3d 10s cubic-bezier(0.45, 0, 0.2, 1) infinite;
          transition:transform 900ms cubic-bezier(0.2, 0, 0.2, 1), filter 900ms cubic-bezier(0.2, 0, 0.2, 1);
          will-change:transform, box-shadow, filter;
        }
        .mw-hero-title-card::before {
          content:"";
          position:absolute;
          inset:-28% -18%;
          background:linear-gradient(110deg, transparent 0%, rgba(255,255,255,0.04) 34%, rgba(255,255,255,0.72) 48%, rgba(189,255,117,0.34) 56%, transparent 72%);
          animation:mwHeroTitleShine 8.5s cubic-bezier(0.45, 0, 0.2, 1) infinite;
          pointer-events:none;
        }
        .mw-hero-title-card:hover {
          animation-play-state:paused;
          transform:perspective(780px) rotateX(3deg) rotateY(2.4deg) translateY(-5px) scale(1.02);
          filter:brightness(1.18) saturate(1.16);
        }
        .mw-hero-title,
        .mw-hero-subtitle {
          position:relative;
          z-index:1;
          animation:mwHeroTextGlow 10s cubic-bezier(0.45, 0, 0.2, 1) infinite;
        }
        button {
          transition:transform 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease, border-color 0.2s ease, opacity 0.2s ease;
        }
        button:hover:not(:disabled) {
          transform:translateY(-1px);
          box-shadow:0 10px 22px rgba(0,0,0,0.14);
        }
        button:active:not(:disabled) {
          transform:translateY(0);
          box-shadow:0 4px 10px rgba(0,0,0,0.12);
        }
        button:disabled {
          animation:none;
        }
        ::-webkit-scrollbar { width:6px; }
        ::-webkit-scrollbar-track { background:transparent; }
        ::-webkit-scrollbar-thumb { background:rgba(156,163,175,0.4); border-radius:3px; }
        textarea { line-height:1.5; }
        textarea:disabled { cursor:not-allowed; }
      `}</style>
    </div>
  );
}
