'use client';

import {
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { APP_HEADER_HEIGHT } from '../lib/app-header';
import { stripBasePath } from '../lib/base-path';
import {
  SAFE_AREA_BOTTOM,
  SAFE_AREA_LEFT,
  SAFE_AREA_RIGHT,
  SAFE_AREA_TOP,
} from '../lib/safe-area';
import { useStarted } from '../lib/started';
import { CalendarIcon, HomeIcon, SettingsIcon } from './AppIcons';
import { BrandMark } from './BrandMark';

const NAV_ITEMS = [
  { href: '/home', label: 'Home', icon: <HomeIcon /> },
  { href: '/calendar', label: 'Calendar', icon: <CalendarIcon /> },
  { href: '/settings', label: 'Settings', icon: <SettingsIcon /> },
] as const;

function normalizePathname(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/';
}

function isOpeningPage(pathname: string): boolean {
  return pathname === '/' || pathname === '/info';
}

function isImmersivePage(pathname: string): boolean {
  return pathname === '/finish';
}

function getActiveHref(pathname: string): string | false {
  const match = NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  return match?.href ?? false;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = normalizePathname(stripBasePath(usePathname()));
  const started = useStarted();
  const immersive = isImmersivePage(pathname);
  const showNav = started === true && !isOpeningPage(pathname) && !immersive;
  const activeHref = showNav ? getActiveHref(pathname) : false;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      {!immersive && (
        <Box
          component="header"
          sx={{
            position: 'sticky',
            top: 0,
            zIndex: 'appBar',
            pt: SAFE_AREA_TOP,
            pl: SAFE_AREA_LEFT,
            pr: SAFE_AREA_RIGHT,
            backgroundColor: 'background.default',
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Stack
            direction="row"
            sx={{
              width: '100%',
              maxWidth: 600,
              mx: 'auto',
              px: 2,
              height: APP_HEADER_HEIGHT,
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
            }}
          >
            <Stack direction="row" sx={{ alignItems: 'center', gap: 2 }}>
              <Stack
                direction="row"
                component={Link}
                href="/info"
                sx={{
                  alignItems: 'center',
                  gap: 1,
                  color: 'primary.light',
                  textDecoration: 'none',
                  '&:hover': { color: 'primary.light' },
                }}
              >
                <BrandMark size={26} alt="" />
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  twig.lift
                </Typography>
              </Stack>
              {showNav && (
                <Box
                  component="nav"
                  aria-label="Primary"
                  sx={{ display: { xs: 'none', md: 'flex' } }}
                >
                  <Tabs value={activeHref} sx={{ minHeight: 48 }}>
                    {NAV_ITEMS.map((item) => (
                      <Tab
                        key={item.href}
                        component={Link}
                        href={item.href}
                        value={item.href}
                        label={item.label}
                        sx={{ minHeight: 48 }}
                      />
                    ))}
                  </Tabs>
                </Box>
              )}
            </Stack>
          </Stack>
        </Box>
      )}

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          pl: SAFE_AREA_LEFT,
          pr: SAFE_AREA_RIGHT,
          pb: {
            xs: showNav ? `calc(72px + ${SAFE_AREA_BOTTOM})` : 0,
            md: 0,
          },
        }}
      >
        {children}
      </Box>

      {showNav && (
        <Paper
          component="nav"
          aria-label="Primary"
          elevation={0}
          sx={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 'appBar',
            display: { xs: 'block', md: 'none' },
            pb: SAFE_AREA_BOTTOM,
            pl: SAFE_AREA_LEFT,
            pr: SAFE_AREA_RIGHT,
            border: 0,
            borderTop: 1,
            borderColor: 'divider',
            borderRadius: 0,
            boxShadow: 'none',
          }}
        >
          <BottomNavigation value={activeHref} showLabels>
            {NAV_ITEMS.map((item) => (
              <BottomNavigationAction
                key={item.href}
                component={Link}
                href={item.href}
                value={item.href}
                label={item.label}
                icon={item.icon}
                aria-current={activeHref === item.href ? 'page' : undefined}
              />
            ))}
          </BottomNavigation>
        </Paper>
      )}
    </Box>
  );
}
