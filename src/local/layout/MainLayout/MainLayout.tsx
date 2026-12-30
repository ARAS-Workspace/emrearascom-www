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

import React from 'react';
import { Outlet } from 'react-router-dom';
import {
  Content,
  Header,
  HeaderContainer,
  HeaderName,
  HeaderMenuButton,
  HeaderNavigation,
  HeaderMenuItem,
  HeaderGlobalBar,
  HeaderSideNavItems,
  SkipToContent,
  SideNav,
  SideNavItems,
} from '@carbon/react';

import { useLocale, useLang, FlagIcon } from '@shared/i18n';
import { useDocumentRoute } from '@shared/lib/useDocumentRoute';
import { useLinkNavigation, useSiteHref } from '@shared/lib/useLinkNavigation';
import { ThemeSwitcher } from '@shared/theme';
import { LanguageLink } from '@shared/ui/LanguageLink';
import { NAV_ITEMS } from '@local/nav';
import { Footer } from '../Footer';
import en from './lang.en.json';
import tr from './lang.tr.json';

// The text of the layout: one file for each language, read through useLang.
const lang = { en, tr };

interface RenderProps {
  isSideNavExpanded: boolean;
  onClickSideNavExpand: () => void;
}

const MainLayout: React.FC = () => {
  const { locale } = useLocale();
  const follow = useLinkNavigation();
  // A link is drawn under the language of the document. The click is still given the route.
  const drawn = useSiteHref();
  const t = useLang(lang);

  const navItems = NAV_ITEMS.map((item) => ({ href: item.href, label: t.nav[item.label] }));

  // The not-found document is one file, served for every missing address,
  // and the menu in it marks the section of none. On the first render of that
  // document the menu is drawn from the route it was rendered from, so what
  // React adopts is what it would have written. Once the document is taken
  // over, the menu follows the router (useDocumentRoute).
  const normalizedPath = useDocumentRoute();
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

  // The page that is open, in the other language: a link to its address there.
  const other = locale === 'en' ? 'tr' : 'en';

  return (
    <HeaderContainer
      render={({ isSideNavExpanded, onClickSideNavExpand }: RenderProps) => (
        <>
          <Header aria-label={t.header.appName}>
            <SkipToContent href="#main-content">{t.skipToContent}</SkipToContent>

            <HeaderMenuButton
              aria-label={isSideNavExpanded ? t.menu.close : t.menu.open}
              onClick={onClickSideNavExpand}
              isActive={isSideNavExpanded}
            />

            <HeaderName
              href={drawn('/')}
              prefix=""
              onClick={(e: React.MouseEvent<HTMLElement>) => go(e, '/', isSideNavExpanded ? onClickSideNavExpand : undefined)}
            >
              {t.header.appName}
            </HeaderName>

            {/* Desktop — top navigation */}
            <HeaderNavigation aria-label={t.header.appName}>
              {navItems.map((item) => (
                <HeaderMenuItem
                  key={item.href}
                  href={drawn(item.href)}
                  isActive={isActive(item.href)}
                  onClick={(e: React.MouseEvent<HTMLElement>) => go(e, item.href)}
                >
                  {item.label}
                </HeaderMenuItem>
              ))}
            </HeaderNavigation>

            <HeaderGlobalBar>
              <ThemeSwitcher />
              <LanguageLink to={other} label={t.language.switchTo} tooltipAlignment="end">
                <FlagIcon locale={other} size={20} />
              </LanguageLink>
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
                      href={drawn(item.href)}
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
