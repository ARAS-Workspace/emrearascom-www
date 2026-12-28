import React from 'react';
import { Link } from 'react-router-dom';
import { Grid, Column } from '@carbon/react';
import { useLang } from '@shared/i18n';
import { MeasurementChoice } from '@shared/measurement';
import en from './lang.en.json';
import tr from './lang.tr.json';
import './Footer.scss';

// The text of the footer: one file for each language, read through useLang.
const lang = { en, tr };

const Footer: React.FC = () => {
  const t = useLang(lang);

  return (
    <footer className="footer">
      <div className="footer-separator" />

      <Grid className="footer-grid" narrow>
        <Column lg={16} md={8} sm={4} className="footer-content-column">
          <p className="footer-copyright-text">{t.copyright.text}</p>

          {/*
            The notice describes the assistant on /ai, but it is reachable from
            every page: someone who wants to know what a site records should not
            have to open the thing that records to find out. A router Link
            rather than an anchor, so the switch costs no reload.
          */}
          <div className="footer-links">
            <Link to="/privacy" className="footer-privacy-link">
              {t.privacy}
            </Link>
            <MeasurementChoice className="footer-privacy-link" />
          </div>
        </Column>
      </Grid>
    </footer>
  );
};

export default Footer;
