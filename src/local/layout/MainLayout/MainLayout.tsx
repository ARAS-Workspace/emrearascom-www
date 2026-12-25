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

import React, { useEffect, useState } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import {
  Content,
  Header,
  HeaderContainer,
  HeaderName,
  HeaderMenuButton,
  HeaderNavigation,
  HeaderMenuItem,
  HeaderGlobalBar,
  HeaderGlobalAction,
  HeaderSideNavItems,
  SkipToContent,
  SideNav,
  SideNavItems,
} from '@carbon/react';

import { useLocale, useLang, FlagIcon } from '@shared/i18n';
import { useLinkNavigation } from '@shared/lib/useLinkNavigation';
import { ThemeSwitcher } from '@shared/theme';
import { NAV_ITEMS } from '@local/nav';
import { Footer } from '../Footer';
import en from './lang/en.json';
import tr from './lang/tr.json';

// The text of the layout: one file for each language, read through useLang.
const lang = { en, tr };

interface RenderProps {
  isSideNavExpanded: boolean;
  onClickSideNavExpand: () => void;
}

/** A path without its trailing slash, for consistent comparison. */
const normalize = (pathname: string): string => pathname.replace(/\/$/, '') || '/';

const MainLayout: React.FC = () => {
  const { locale, changeLocale } = useLocale();
  const location = useLocation();
  const follow = useLinkNavigation();
  const t = useLang(lang);

  const navItems = NAV_ITEMS.map((item) => ({ href: item.href, label: t.nav[item.label] }));

  // The not-found document is one file, served for every missing address,
  // and the menu in it marks the section of none. On the first render of that
  // document the menu is drawn from the address it was rendered from (the
  // prerender writes it on <html>), so what React adopts is what it would
  // have written. Once mounted, the menu follows the address.
  const [documentPath, setDocumentPath] = useState<string | null>(() => {
    if (typeof document === 'undefined') return null;
    const rendered = document.documentElement.getAttribute('data-route');
    return rendered !== null && normalize(rendered) !== normalize(location.pathname) ? rendered : null;
  });
  useEffect(() => {
    document.documentElement.removeAttribute('data-route');
    setDocumentPath(null);
  }, []);

  const normalizedPath = normalize(documentPath ?? location.pathname);
  const isActive = (href: string) =>
    href === '/'
      ? normalizedPath === '/'
      : normalizedPath === href || normalizedPath.startsWith(`${href}/`);

  // A link of the menus moves in place; a modifier key or the middle button
  // opens it the browser's way. A menu open over the page folds once a link of
  // it is followed.
  const go = (e: React.MouseEvent<HTMLElement>, href: string, close?: () => void) => {
    follow(e, href);
    close?.();
  };

  const handleLocaleToggle = () => changeLocale(locale === 'en' ? 'tr' : 'en');

  return (
    <HeaderContainer
      render={({ isSideNavExpanded, onClickSideNavExpand }: RenderProps) => (
        <>
          {/* A move starts at the top of the new page; going back or forward
              finds the place the visitor left. */}
          <ScrollRestoration />
          <Header aria-label={t.header.appName}>
            <SkipToContent href="#main-content" />

            <HeaderMenuButton
              aria-label={isSideNavExpanded ? t.menu.close : t.menu.open}
              onClick={onClickSideNavExpand}
              isActive={isSideNavExpanded}
            />

            <HeaderName href="/" prefix="" onClick={(e: React.MouseEvent<HTMLElement>) => go(e, '/')}>
              {t.header.appName}
            </HeaderName>

            {/* Desktop — top navigation */}
            <HeaderNavigation aria-label={t.header.appName}>
              {navItems.map((item) => (
                <HeaderMenuItem
                  key={item.href}
                  href={item.href}
                  isActive={isActive(item.href)}
                  onClick={(e: React.MouseEvent<HTMLElement>) => go(e, item.href)}
                >
                  {item.label}
                </HeaderMenuItem>
              ))}
            </HeaderNavigation>

            <HeaderGlobalBar>
              <ThemeSwitcher />
              <HeaderGlobalAction
                aria-label={t.language.switchTo}
                onClick={handleLocaleToggle}
                tooltipAlignment="end"
              >
                <FlagIcon locale={locale === 'en' ? 'tr' : 'en'} size={20} />
              </HeaderGlobalAction>
            </HeaderGlobalBar>

            {/* Mobile — overlay side navigation mirroring the top nav.
                isPersistent={false} → the nav collapses to 0-width on every
                breakpoint (class `--hidden`) and only opens as an overlay when
                the hamburger sets `expanded`; without it Carbon's `--ux` rail
                stays a persistent 256px panel on desktop and overlaps content. */}
            <SideNav
              aria-label={t.menu.label}
              expanded={isSideNavExpanded}
              onSideNavBlur={onClickSideNavExpand}
              isPersistent={false}
            >
              <SideNavItems>
                <HeaderSideNavItems>
                  {navItems.map((item) => (
                    <HeaderMenuItem
                      key={`mobile-${item.href}`}
                      href={item.href}
                      isActive={isActive(item.href)}
                      onClick={(e: React.MouseEvent<HTMLElement>) => go(e, item.href, onClickSideNavExpand)}
                    >
                      {item.label}
                    </HeaderMenuItem>
                  ))}
                </HeaderSideNavItems>
              </SideNavItems>
            </SideNav>
          </Header>

          <Content id="main-content">
            <Outlet />
          </Content>

          <Footer />
        </>
      )}
    />
  );
};

export default MainLayout;
