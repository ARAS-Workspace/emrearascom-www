// SPDX-License-Identifier: AGPL-3.0-or-later
/*
 * Copyright (C) 2026 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of emrearas.com.
 *
 * emrearas.com is free software: you can redistribute it and/or modify it
 * under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at your
 * option) any later version. See <https://www.gnu.org/licenses/>.
 */

import React, { useState } from 'react';
import { Modal, CodeSnippet, InlineNotification } from '@carbon/react';
import { Password } from '@carbon/icons-react';

import { useLang } from '@shared/i18n';
import publicKey from './public-key.asc?raw';
import fingerprint from './fingerprint.txt?raw';
import en from './lang.en.json';
import tr from './lang.tr.json';
import './PgpKey.scss';

// The text of the link and the dialog: one file for each language, read
// through useLang.
const lang = { en, tr };

/**
 * A link-styled trigger (sits beside the intro's GitHub / e-mail links) that
 * opens a modal holding the owner's PGP public key in a Carbon CodeSnippet —
 * a scrollable code block with a built-in copy button, so the key can be lifted
 * straight into a keyring. The key is inlined from an .asc asset.
 *
 * The key is the messaging key. Above it the modal gives a note on its
 * algorithm and on the GnuPG versions that can use it, and the fingerprint in
 * a one-line snippet with its own copy button. Both assets hold what
 * SECURITY.md on the main branch of phantom-wg publishes.
 */
const PgpKey: React.FC = () => {
  const [open, setOpen] = useState(false);
  const t = useLang(lang);

  return (
    <>
      <button
        type="button"
        className="home-link home-pgp-trigger"
        onClick={() => setOpen(true)}
        aria-label={t.aria}
      >
        {t.label}
        <Password size={16} className="home-pgp-trigger__icon" />
      </button>

      <Modal
        open={open}
        onRequestClose={() => setOpen(false)}
        passiveModal
        size="lg"
        className="pgp-modal"
        modalHeading={t.heading}
        modalAriaLabel={t.heading}
        closeButtonLabel={t.close}
      >
        <InlineNotification
          kind="info"
          lowContrast
          hideCloseButton
          className="home-pgp-notice"
          title={t.noticeTitle}
          subtitle={t.notice}
        />
        <p className="home-pgp-fingerprint__label">{t.fingerprint}</p>
        <CodeSnippet
          type="single"
          aria-label={t.fingerprint}
          feedback={t.copied}
          copyButtonDescription={t.copyFingerprint}
          className="home-pgp-fingerprint"
        >
          {fingerprint.trim()}
        </CodeSnippet>
        <CodeSnippet
          type="multi"
          aria-label={t.heading}
          feedback={t.copied}
          copyButtonDescription={t.copy}
          showMoreText={t.showMore}
          showLessText={t.showLess}
          className="home-pgp-snippet"
        >
          {publicKey.trim()}
        </CodeSnippet>
      </Modal>
    </>
  );
};

export default PgpKey;
