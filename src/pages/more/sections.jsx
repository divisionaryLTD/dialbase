import { IconBell, IconBot, IconCard, IconChart, IconFile, IconHelp, IconHistory, IconIdea, IconPhone, IconPlug, IconSettings, IconShield, IconUsers } from '../../components/Icons.jsx'
import Analytics from './Analytics.jsx'
import Compliance from './Compliance.jsx'
import Notifications from './Notifications.jsx'
import Settings from './Settings.jsx'
import Help from './Help.jsx'
import Features from './Features.jsx'
import Changelog from './Changelog.jsx'

// The sections under More. Page is set for the ones that work in this version.
export const SECTIONS = [
  { id: 'analytics', name: 'Analytics', icon: <IconChart />, Page: Analytics,
    desc: 'Records by postcode area and status, pipeline speed, network completion over time, outreach performance, forecasts' },
  { id: 'agents', name: 'Agents & automations', icon: <IconBot />,
    desc: 'Background bots and personas, trigger rules, activity log' },
  { id: 'phone', name: 'Phone system', icon: <IconPhone />,
    desc: 'Numbers, call routing and flows, voicemail, call recording' },
  { id: 'integrations', name: 'Integrations', icon: <IconPlug />,
    desc: 'Admin panel connections, API keys, webhooks, carrier account' },
  { id: 'compliance', name: 'Compliance', icon: <IconShield />, Page: Compliance,
    desc: 'TPS screening, consent records, do-not-contact lists, call windows, audit log' },
  { id: 'team', name: 'Team & users', icon: <IconUsers />,
    desc: 'Users, roles and permissions for this organisation' },
  { id: 'templates', name: 'Templates', icon: <IconFile />,
    desc: 'Call scripts, SMS and email templates' },
  { id: 'notifications', name: 'Notifications', icon: <IconBell />, Page: Notifications,
    desc: 'Callback reminders and a morning summary, sent to your Mac or phone' },
  { id: 'settings', name: 'Settings', icon: <IconSettings />, Page: Settings,
    desc: 'Organisation profile, networks, services, record fields' },
  { id: 'billing', name: 'Billing', icon: <IconCard />,
    desc: 'Plan, usage (minutes, messages, numbers), invoices' },
  { id: 'features', name: 'Features', icon: <IconIdea />, Page: Features,
    desc: 'Everything Dialbase does, with your ratings and notes, and your feature requests' },
  { id: 'changelog', name: 'Changelog', icon: <IconHistory />, Page: Changelog,
    desc: 'Every change made to Dialbase, newest first' },
  { id: 'help', name: 'Help & support', icon: <IconHelp />, Page: Help,
    desc: 'Guides, system status, contact support' },
]
