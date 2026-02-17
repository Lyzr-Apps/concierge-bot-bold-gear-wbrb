'use client'

import * as React from 'react'
import { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { cn, generateUUID } from '@/lib/utils'
import { KnowledgeBaseUpload } from '@/components/KnowledgeBaseUpload'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { FiSend, FiArrowRight, FiCalendar, FiMessageSquare, FiRefreshCw, FiCheck, FiClock, FiUser, FiMapPin, FiPhone, FiMail, FiStar, FiAlertCircle, FiChevronDown, FiChevronUp, FiSettings, FiX, FiLoader, FiInfo, FiDatabase } from 'react-icons/fi'
import { HiOutlineSparkles } from 'react-icons/hi'
import { RiHotelLine, RiRestaurantLine, RiCarLine, RiSpa2Line } from 'react-icons/ri'
import { BsConcierge, BsBell, BsTools, BsClipboard2Check } from 'react-icons/bs'
import { MdOutlineRoomService, MdOutlineLocalDining, MdOutlineCleaningServices } from 'react-icons/md'

// --- Constants ---
const PRE_ARRIVAL_AGENT_ID = '699437c280bf7d6ada1c8fe7'
const IN_STAY_AGENT_ID = '699437aa5933318048407f26'
const REQUEST_MANAGER_AGENT_ID = '699437aa80bf7d6ada1c8fe1'
const RAG_ID = '699437737049059138dd1705'

// --- Interfaces ---
interface GuestRequest {
  id: string
  guest_name: string
  room_number: string
  category: string
  request_description: string
  priority: string
  status: 'pending' | 'in_progress' | 'completed'
  timestamp: string
  staff_notes: string
  source: 'pre-arrival' | 'chat' | 'manager'
}

interface ChatMessage {
  id: string
  role: 'guest' | 'concierge'
  content: string
  timestamp: string
}

interface PreArrivalForm {
  guestName: string
  roomNumber: string
  bedType: string
  floorPreference: string
  view: string
  pillowType: string
  linenPreferences: string[]
  dietaryRestrictions: string[]
  breakfastTime: string
  occasionType: string
  occasionDate: string
  specialNotes: string
  arrivalTime: string
  transportNeeds: string
}

interface PreArrivalResponse {
  guest_name?: string
  confirmation_summary?: string
  staff_actions?: Array<{
    category?: string
    action?: string
    priority?: string
    notes?: string
  }>
  special_notes?: string
  occasion_suggestions?: string
}

interface StaffAction {
  category: string
  action: string
  priority: string
  notes: string
}

// --- Sample Data ---
const SAMPLE_REQUESTS: GuestRequest[] = [
  {
    id: 'sr-001',
    guest_name: 'Eleanor Whitfield',
    room_number: '1204',
    category: 'housekeeping',
    request_description: 'Extra set of Egyptian cotton towels and a second bathrobe',
    priority: 'medium',
    status: 'pending',
    timestamp: '2024-03-15T14:30:00Z',
    staff_notes: 'VIP guest - ensure premium quality',
    source: 'chat'
  },
  {
    id: 'sr-002',
    guest_name: 'James Harrington',
    room_number: '806',
    category: 'dining',
    request_description: 'In-room breakfast for two, gluten-free options required',
    priority: 'high',
    status: 'pending',
    timestamp: '2024-03-15T15:00:00Z',
    staff_notes: 'Severe gluten allergy - cross-contamination alert',
    source: 'pre-arrival'
  },
  {
    id: 'sr-003',
    guest_name: 'Sofia Chen',
    room_number: '1502',
    category: 'spa',
    request_description: 'Couples massage booking for anniversary celebration',
    priority: 'medium',
    status: 'in_progress',
    timestamp: '2024-03-15T13:15:00Z',
    staff_notes: 'Anniversary package - complimentary champagne',
    source: 'chat'
  },
  {
    id: 'sr-004',
    guest_name: 'Alexander Muller',
    room_number: '910',
    category: 'transport',
    request_description: 'Airport transfer tomorrow at 6:00 AM, executive sedan',
    priority: 'high',
    status: 'pending',
    timestamp: '2024-03-15T16:45:00Z',
    staff_notes: 'Early departure - confirm with driver',
    source: 'chat'
  },
  {
    id: 'sr-005',
    guest_name: 'Victoria Ashworth',
    room_number: '2001',
    category: 'special',
    request_description: 'Arrange rose petal turndown and champagne for honeymoon suite',
    priority: 'high',
    status: 'pending',
    timestamp: '2024-03-15T12:00:00Z',
    staff_notes: 'Honeymoon couple arriving at 4 PM',
    source: 'pre-arrival'
  }
]

const SAMPLE_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'sc-001',
    role: 'concierge',
    content: 'Welcome to Grand Luxe. I am your personal concierge. How may I make your stay exceptional today?',
    timestamp: new Date(Date.now() - 3600000).toISOString()
  },
  {
    id: 'sc-002',
    role: 'guest',
    content: 'I would like to book a table at your finest restaurant for tonight, party of two.',
    timestamp: new Date(Date.now() - 3500000).toISOString()
  },
  {
    id: 'sc-003',
    role: 'concierge',
    content: 'I would be delighted to arrange that for you. Our signature restaurant, **Le Jardin**, offers an exquisite seven-course tasting menu this evening. I can reserve a window table with garden views for 8:00 PM. Shall I also arrange a pre-dinner cocktail at the Amber Lounge? Our mixologist has crafted a special seasonal menu.',
    timestamp: new Date(Date.now() - 3400000).toISOString()
  }
]

// --- Helpers ---
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-serif font-medium text-sm mt-3 mb-1 tracking-wider">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-serif font-medium text-base mt-3 mb-1 tracking-wider">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-serif font-medium text-lg mt-4 mb-2 tracking-wider">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm leading-relaxed">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-medium">{part}</strong>
    ) : (
      part
    )
  )
}

function parseAgentResult(rawResult: unknown): Record<string, unknown> {
  if (!rawResult) return {}
  if (typeof rawResult === 'string') {
    try {
      return JSON.parse(rawResult)
    } catch {
      return { message: rawResult }
    }
  }
  if (typeof rawResult === 'object') return rawResult as Record<string, unknown>
  return { message: String(rawResult) }
}

function formatTimestamp(ts: string): string {
  if (!ts) return ''
  try {
    const d = new Date(ts)
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  } catch {
    return ts
  }
}

function getPriorityColor(priority: string): string {
  const p = (priority ?? '').toLowerCase()
  if (p === 'high') return 'bg-red-100 text-red-800 border-red-200'
  if (p === 'medium') return 'bg-amber-100 text-amber-800 border-amber-200'
  if (p === 'low') return 'bg-green-100 text-green-800 border-green-200'
  return 'bg-muted text-muted-foreground'
}

function getPriorityDot(priority: string): string {
  const p = (priority ?? '').toLowerCase()
  if (p === 'high') return 'bg-red-500'
  if (p === 'medium') return 'bg-amber-500'
  if (p === 'low') return 'bg-green-500'
  return 'bg-muted-foreground'
}

function getCategoryColor(category: string): string {
  const c = (category ?? '').toLowerCase()
  if (c === 'housekeeping') return 'bg-blue-50 text-blue-700 border-blue-200'
  if (c === 'dining' || c === 'f&b') return 'bg-orange-50 text-orange-700 border-orange-200'
  if (c === 'maintenance') return 'bg-slate-50 text-slate-700 border-slate-200'
  if (c === 'transport') return 'bg-purple-50 text-purple-700 border-purple-200'
  if (c === 'spa') return 'bg-teal-50 text-teal-700 border-teal-200'
  if (c === 'special' || c === 'special arrangements') return 'bg-pink-50 text-pink-700 border-pink-200'
  if (c === 'room setup') return 'bg-indigo-50 text-indigo-700 border-indigo-200'
  return 'bg-muted text-muted-foreground'
}

function getStatusLabel(status: string): string {
  const s = (status ?? '').toLowerCase().replace(/_/g, ' ').replace(/-/g, ' ')
  if (s === 'pending') return 'Pending'
  if (s === 'in progress') return 'In Progress'
  if (s === 'completed') return 'Completed'
  return status ?? 'Unknown'
}

// --- Sub-components ---

function WelcomeScreen({ onNavigate }: { onNavigate: (tab: string) => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] px-8">
      <div className="text-center max-w-2xl mb-16">
        <div className="flex items-center justify-center gap-3 mb-6">
          <HiOutlineSparkles className="w-5 h-5 text-primary" />
          <span className="text-xs tracking-[0.25em] uppercase text-muted-foreground font-light">Welcome to</span>
          <HiOutlineSparkles className="w-5 h-5 text-primary" />
        </div>
        <h1 className="font-serif text-5xl font-light tracking-wider text-foreground mb-4">
          Grand Luxe
        </h1>
        <p className="text-muted-foreground text-sm tracking-wider leading-relaxed font-light max-w-md mx-auto">
          Your personal concierge, at your service. Allow us to curate every detail of your stay for an experience beyond expectation.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-2xl">
        <Card className="border border-border bg-card hover:shadow-md transition-all duration-300 cursor-pointer group" onClick={() => onNavigate('pre-arrival')}>
          <CardContent className="p-10 text-center">
            <div className="w-14 h-14 mx-auto mb-6 flex items-center justify-center border border-primary/30 text-primary">
              <FiCalendar className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-lg tracking-wider mb-3 font-light">Prepare My Stay</h3>
            <p className="text-muted-foreground text-xs tracking-wider leading-relaxed mb-6 font-light">
              Share your preferences in advance so we may personalize every detail before your arrival.
            </p>
            <div className="flex items-center justify-center gap-2 text-primary text-xs tracking-widest uppercase group-hover:gap-3 transition-all duration-300">
              <span>Begin</span>
              <FiArrowRight className="w-3.5 h-3.5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card hover:shadow-md transition-all duration-300 cursor-pointer group" onClick={() => onNavigate('concierge')}>
          <CardContent className="p-10 text-center">
            <div className="w-14 h-14 mx-auto mb-6 flex items-center justify-center border border-primary/30 text-primary">
              <FiMessageSquare className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-lg tracking-wider mb-3 font-light">Chat with Concierge</h3>
            <p className="text-muted-foreground text-xs tracking-wider leading-relaxed mb-6 font-light">
              Our AI concierge is available around the clock to assist with any request during your stay.
            </p>
            <div className="flex items-center justify-center gap-2 text-primary text-xs tracking-widest uppercase group-hover:gap-3 transition-all duration-300">
              <span>Connect</span>
              <FiArrowRight className="w-3.5 h-3.5" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-20 text-center">
        <Separator className="mb-8 max-w-xs mx-auto" />
        <div className="flex items-center justify-center gap-8 text-muted-foreground">
          <div className="flex items-center gap-2 text-xs tracking-wider">
            <FiPhone className="w-3.5 h-3.5" />
            <span className="font-light">+1 (555) 123-4567</span>
          </div>
          <div className="flex items-center gap-2 text-xs tracking-wider">
            <FiMail className="w-3.5 h-3.5" />
            <span className="font-light">concierge@grandluxe.com</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function PreArrivalScreen({
  onSubmit,
  loading,
  confirmation,
  onBack,
  sampleMode
}: {
  onSubmit: (form: PreArrivalForm) => void
  loading: boolean
  confirmation: PreArrivalResponse | null
  onBack: () => void
  sampleMode: boolean
}) {
  const defaultForm: PreArrivalForm = {
    guestName: '',
    roomNumber: '',
    bedType: '',
    floorPreference: '',
    view: '',
    pillowType: '',
    linenPreferences: [],
    dietaryRestrictions: [],
    breakfastTime: '',
    occasionType: '',
    occasionDate: '',
    specialNotes: '',
    arrivalTime: '',
    transportNeeds: ''
  }

  const sampleForm: PreArrivalForm = {
    guestName: 'Eleanor Whitfield',
    roomNumber: '1204',
    bedType: 'king',
    floorPreference: 'high',
    view: 'ocean',
    pillowType: 'soft',
    linenPreferences: ['silk-sheets', 'extra-blankets'],
    dietaryRestrictions: ['gluten-free'],
    breakfastTime: 'standard',
    occasionType: 'anniversary',
    occasionDate: '2024-04-12',
    specialNotes: 'Celebrating our 10th wedding anniversary. My husband loves dark chocolate.',
    arrivalTime: '15:00',
    transportNeeds: 'airport-transfer'
  }

  const [form, setForm] = useState<PreArrivalForm>(sampleMode ? sampleForm : defaultForm)

  useEffect(() => {
    setForm(sampleMode ? sampleForm : defaultForm)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sampleMode])

  const updateField = (field: keyof PreArrivalForm, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  const toggleCheckbox = (field: 'linenPreferences' | 'dietaryRestrictions', value: string) => {
    setForm(prev => {
      const arr = prev[field]
      if (arr.includes(value)) {
        return { ...prev, [field]: arr.filter(v => v !== value) }
      } else {
        return { ...prev, [field]: [...arr, value] }
      }
    })
  }

  const handleSubmit = () => {
    if (!form.guestName.trim()) return
    onSubmit(form)
  }

  if (confirmation) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <Card className="border border-border bg-card">
          <CardHeader className="text-center pb-2">
            <div className="w-16 h-16 mx-auto mb-4 flex items-center justify-center border border-primary/30 text-primary">
              <FiCheck className="w-8 h-8" />
            </div>
            <CardTitle className="font-serif text-2xl font-light tracking-wider">Preferences Confirmed</CardTitle>
            <CardDescription className="tracking-wider text-xs mt-2">
              Thank you, {confirmation?.guest_name ?? form.guestName}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 pt-4">
            {confirmation?.confirmation_summary && (
              <div className="p-6 bg-secondary border border-border">
                <h4 className="font-serif text-sm tracking-wider mb-3 font-medium">Confirmation Summary</h4>
                <div className="text-muted-foreground">{renderMarkdown(confirmation.confirmation_summary)}</div>
              </div>
            )}

            {Array.isArray(confirmation?.staff_actions) && confirmation.staff_actions.length > 0 && (
              <div className="p-6 bg-secondary border border-border">
                <h4 className="font-serif text-sm tracking-wider mb-4 font-medium">Staff Preparation Items</h4>
                <div className="space-y-3">
                  {confirmation.staff_actions.map((action, idx) => (
                    <div key={idx} className="flex items-start gap-3 p-3 bg-card border border-border">
                      <div className={cn('w-2 h-2 mt-1.5 flex-shrink-0', getPriorityDot(action?.priority ?? ''))} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="outline" className={cn('text-[10px] tracking-wider uppercase', getCategoryColor(action?.category ?? ''))}>
                            {action?.category ?? 'General'}
                          </Badge>
                          <Badge variant="outline" className={cn('text-[10px] tracking-wider uppercase', getPriorityColor(action?.priority ?? ''))}>
                            {action?.priority ?? 'normal'}
                          </Badge>
                        </div>
                        <p className="text-sm font-light">{action?.action ?? ''}</p>
                        {action?.notes && <p className="text-xs text-muted-foreground mt-1 font-light">{action.notes}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {confirmation?.special_notes && (
              <div className="p-6 bg-secondary border border-border">
                <h4 className="font-serif text-sm tracking-wider mb-3 font-medium">Special Notes</h4>
                <div className="text-muted-foreground text-sm font-light">{renderMarkdown(confirmation.special_notes)}</div>
              </div>
            )}

            {confirmation?.occasion_suggestions && (
              <div className="p-6 bg-secondary border border-border">
                <h4 className="font-serif text-sm tracking-wider mb-3 font-medium flex items-center gap-2">
                  <FiStar className="w-4 h-4 text-primary" />
                  Occasion Suggestions
                </h4>
                <div className="text-muted-foreground text-sm font-light">{renderMarkdown(confirmation.occasion_suggestions)}</div>
              </div>
            )}
          </CardContent>
          <CardFooter className="justify-center pt-6">
            <Button variant="outline" onClick={onBack} className="tracking-widest text-xs uppercase">
              Back to Welcome
            </Button>
          </CardFooter>
        </Card>
      </div>
    )
  }

  return (
    <ScrollArea className="h-[calc(100vh-120px)]">
      <div className="max-w-2xl mx-auto py-8 px-4">
        <div className="text-center mb-10">
          <h2 className="font-serif text-2xl font-light tracking-wider mb-2">Pre-Arrival Preferences</h2>
          <p className="text-muted-foreground text-xs tracking-wider font-light">
            Help us prepare for your arrival by sharing your preferences
          </p>
        </div>

        <div className="space-y-10">
          {/* Guest Information */}
          <section>
            <h3 className="font-serif text-sm tracking-[0.15em] uppercase text-muted-foreground mb-6 flex items-center gap-3">
              <FiUser className="w-4 h-4" />
              Guest Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label className="text-xs tracking-wider uppercase font-light">Guest Name *</Label>
                <Input value={form.guestName} onChange={e => updateField('guestName', e.target.value)} placeholder="Full name" className="bg-card border-border" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs tracking-wider uppercase font-light">Room Number</Label>
                <Input value={form.roomNumber} onChange={e => updateField('roomNumber', e.target.value)} placeholder="e.g. 1204" className="bg-card border-border" />
              </div>
            </div>
          </section>

          <Separator />

          {/* Room Preferences */}
          <section>
            <h3 className="font-serif text-sm tracking-[0.15em] uppercase text-muted-foreground mb-6 flex items-center gap-3">
              <RiHotelLine className="w-4 h-4" />
              Room Preferences
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label className="text-xs tracking-wider uppercase font-light">Bed Type</Label>
                <Select value={form.bedType} onValueChange={v => updateField('bedType', v)}>
                  <SelectTrigger className="bg-card border-border"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="king">King</SelectItem>
                    <SelectItem value="queen">Queen</SelectItem>
                    <SelectItem value="twin">Twin</SelectItem>
                    <SelectItem value="double">Double</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs tracking-wider uppercase font-light">Floor Preference</Label>
                <Select value={form.floorPreference} onValueChange={v => updateField('floorPreference', v)}>
                  <SelectTrigger className="bg-card border-border"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High Floor</SelectItem>
                    <SelectItem value="mid">Mid Floor</SelectItem>
                    <SelectItem value="low">Low Floor</SelectItem>
                    <SelectItem value="no-preference">No Preference</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs tracking-wider uppercase font-light">View</Label>
                <Select value={form.view} onValueChange={v => updateField('view', v)}>
                  <SelectTrigger className="bg-card border-border"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="city">City View</SelectItem>
                    <SelectItem value="garden">Garden View</SelectItem>
                    <SelectItem value="ocean">Ocean View</SelectItem>
                    <SelectItem value="no-preference">No Preference</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </section>

          <Separator />

          {/* Comfort */}
          <section>
            <h3 className="font-serif text-sm tracking-[0.15em] uppercase text-muted-foreground mb-6 flex items-center gap-3">
              <BsBell className="w-4 h-4" />
              Comfort
            </h3>
            <div className="space-y-6">
              <div className="space-y-2">
                <Label className="text-xs tracking-wider uppercase font-light">Pillow Type</Label>
                <Select value={form.pillowType} onValueChange={v => updateField('pillowType', v)}>
                  <SelectTrigger className="bg-card border-border max-w-xs"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="soft">Soft</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="firm">Firm</SelectItem>
                    <SelectItem value="hypoallergenic">Hypoallergenic</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-3">
                <Label className="text-xs tracking-wider uppercase font-light">Linen Preferences</Label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { value: 'extra-blankets', label: 'Extra Blankets' },
                    { value: 'silk-sheets', label: 'Silk Sheets' },
                    { value: 'extra-towels', label: 'Extra Towels' },
                    { value: 'bathrobe', label: 'Bathrobe' }
                  ].map(item => (
                    <div key={item.value} className="flex items-center gap-2">
                      <Checkbox id={`linen-${item.value}`} checked={form.linenPreferences.includes(item.value)} onCheckedChange={() => toggleCheckbox('linenPreferences', item.value)} />
                      <Label htmlFor={`linen-${item.value}`} className="text-xs font-light cursor-pointer">{item.label}</Label>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <Separator />

          {/* Dining */}
          <section>
            <h3 className="font-serif text-sm tracking-[0.15em] uppercase text-muted-foreground mb-6 flex items-center gap-3">
              <RiRestaurantLine className="w-4 h-4" />
              Dining
            </h3>
            <div className="space-y-6">
              <div className="space-y-3">
                <Label className="text-xs tracking-wider uppercase font-light">Dietary Restrictions</Label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { value: 'vegetarian', label: 'Vegetarian' },
                    { value: 'vegan', label: 'Vegan' },
                    { value: 'gluten-free', label: 'Gluten-Free' },
                    { value: 'halal', label: 'Halal' },
                    { value: 'kosher', label: 'Kosher' },
                    { value: 'nut-free', label: 'Nut-Free' },
                    { value: 'lactose-free', label: 'Lactose-Free' }
                  ].map(item => (
                    <div key={item.value} className="flex items-center gap-2">
                      <Checkbox id={`diet-${item.value}`} checked={form.dietaryRestrictions.includes(item.value)} onCheckedChange={() => toggleCheckbox('dietaryRestrictions', item.value)} />
                      <Label htmlFor={`diet-${item.value}`} className="text-xs font-light cursor-pointer">{item.label}</Label>
                    </div>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs tracking-wider uppercase font-light">Breakfast Time</Label>
                <Select value={form.breakfastTime} onValueChange={v => updateField('breakfastTime', v)}>
                  <SelectTrigger className="bg-card border-border max-w-xs"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="early">Early (6-7 AM)</SelectItem>
                    <SelectItem value="standard">Standard (7-9 AM)</SelectItem>
                    <SelectItem value="late">Late (9-11 AM)</SelectItem>
                    <SelectItem value="in-room">In-Room</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </section>

          <Separator />

          {/* Special Occasions */}
          <section>
            <h3 className="font-serif text-sm tracking-[0.15em] uppercase text-muted-foreground mb-6 flex items-center gap-3">
              <FiStar className="w-4 h-4" />
              Special Occasions
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label className="text-xs tracking-wider uppercase font-light">Occasion Type</Label>
                <Select value={form.occasionType} onValueChange={v => updateField('occasionType', v)}>
                  <SelectTrigger className="bg-card border-border"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="birthday">Birthday</SelectItem>
                    <SelectItem value="anniversary">Anniversary</SelectItem>
                    <SelectItem value="honeymoon">Honeymoon</SelectItem>
                    <SelectItem value="proposal">Proposal</SelectItem>
                    <SelectItem value="none">None</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs tracking-wider uppercase font-light">Occasion Date</Label>
                <Input type="date" value={form.occasionDate} onChange={e => updateField('occasionDate', e.target.value)} className="bg-card border-border" />
              </div>
            </div>
            <div className="mt-6 space-y-2">
              <Label className="text-xs tracking-wider uppercase font-light">Special Notes</Label>
              <Textarea value={form.specialNotes} onChange={e => updateField('specialNotes', e.target.value)} placeholder="Any additional details we should know..." rows={4} className="bg-card border-border resize-none" />
            </div>
          </section>

          <Separator />

          {/* Arrival Details */}
          <section>
            <h3 className="font-serif text-sm tracking-[0.15em] uppercase text-muted-foreground mb-6 flex items-center gap-3">
              <RiCarLine className="w-4 h-4" />
              Arrival Details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label className="text-xs tracking-wider uppercase font-light">Estimated Arrival Time</Label>
                <Input type="time" value={form.arrivalTime} onChange={e => updateField('arrivalTime', e.target.value)} className="bg-card border-border" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs tracking-wider uppercase font-light">Transport Needs</Label>
                <Select value={form.transportNeeds} onValueChange={v => updateField('transportNeeds', v)}>
                  <SelectTrigger className="bg-card border-border"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="airport-transfer">Airport Transfer</SelectItem>
                    <SelectItem value="car-rental">Car Rental</SelectItem>
                    <SelectItem value="none">None</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </section>

          <div className="pt-6 pb-12">
            <Button onClick={handleSubmit} disabled={loading || !form.guestName.trim()} className="w-full bg-primary text-primary-foreground hover:bg-primary/90 tracking-widest text-xs uppercase py-6 transition-all duration-300">
              {loading ? (
                <span className="flex items-center gap-2">
                  <FiRefreshCw className="w-4 h-4 animate-spin" />
                  Processing Preferences...
                </span>
              ) : (
                'Submit Preferences'
              )}
            </Button>
          </div>
        </div>
      </div>
    </ScrollArea>
  )
}

function ConciergeChat({
  messages,
  onSend,
  loading,
  sampleMode
}: {
  messages: ChatMessage[]
  onSend: (msg: string) => void
  loading: boolean
  sampleMode: boolean
}) {
  const [inputValue, setInputValue] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const displayMessages = sampleMode && messages.length === 0 ? SAMPLE_CHAT_MESSAGES : messages

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [displayMessages.length])

  const handleSend = () => {
    const trimmed = inputValue.trim()
    if (!trimmed || loading) return
    onSend(trimmed)
    setInputValue('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const quickActions = ['Room Service', 'Local Dining', 'Spa Booking', 'Transportation', 'Housekeeping']

  return (
    <div className="flex flex-col h-[calc(100vh-120px)]">
      {/* Messages */}
      <ScrollArea className="flex-1 px-4 md:px-8">
        <div className="max-w-3xl mx-auto py-6 space-y-6">
          {displayMessages.length === 0 && (
            <div className="text-center py-20">
              <div className="w-16 h-16 mx-auto mb-6 flex items-center justify-center border border-primary/30 text-primary">
                <BsConcierge className="w-7 h-7" />
              </div>
              <h3 className="font-serif text-xl tracking-wider font-light mb-3">Your Personal Concierge</h3>
              <p className="text-muted-foreground text-xs tracking-wider font-light max-w-sm mx-auto leading-relaxed">
                I am here to assist you with dining reservations, spa bookings, local recommendations, room service, and anything else to elevate your stay.
              </p>
              <div className="mt-8 space-y-2">
                <p className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground">Try asking about</p>
                <div className="flex flex-wrap justify-center gap-2 max-w-md mx-auto">
                  {['Best restaurants nearby', 'Book a spa treatment', 'Airport shuttle schedule'].map(q => (
                    <button key={q} onClick={() => { setInputValue(q) }} className="text-xs px-4 py-2 border border-border text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all duration-300 tracking-wider font-light">
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {displayMessages.map(msg => (
            <div key={msg.id} className={cn('flex', msg.role === 'guest' ? 'justify-end' : 'justify-start')}>
              <div className={cn('max-w-[80%]', msg.role === 'guest' ? 'items-end' : 'items-start')}>
                <div className="flex items-center gap-2 mb-1.5">
                  {msg.role === 'concierge' && (
                    <div className="w-6 h-6 flex items-center justify-center border border-primary/30 text-primary flex-shrink-0">
                      <BsConcierge className="w-3 h-3" />
                    </div>
                  )}
                  <span className="text-[10px] tracking-[0.15em] uppercase text-muted-foreground">
                    {msg.role === 'concierge' ? 'Concierge' : 'You'}
                  </span>
                  <span className="text-[10px] text-muted-foreground/60">{formatTimestamp(msg.timestamp)}</span>
                </div>
                <div className={cn('p-4 border', msg.role === 'guest' ? 'bg-primary/5 border-primary/20' : 'bg-card border-border')}>
                  <div className="text-sm font-light leading-relaxed">{renderMarkdown(msg.content)}</div>
                </div>
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="max-w-[80%]">
                <div className="flex items-center gap-2 mb-1.5">
                  <div className="w-6 h-6 flex items-center justify-center border border-primary/30 text-primary flex-shrink-0">
                    <BsConcierge className="w-3 h-3" />
                  </div>
                  <span className="text-[10px] tracking-[0.15em] uppercase text-muted-foreground">Concierge</span>
                </div>
                <div className="p-4 border border-border bg-card">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <FiRefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span className="font-light tracking-wider">Preparing your response...</span>
                  </div>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      {/* Quick Actions */}
      <div className="px-4 md:px-8 py-3 border-t border-border bg-background/50">
        <div className="max-w-3xl mx-auto flex flex-wrap gap-2">
          {quickActions.map(action => (
            <button key={action} onClick={() => onSend(action)} disabled={loading} className="text-[10px] tracking-[0.15em] uppercase px-4 py-2 border border-border text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all duration-300 disabled:opacity-50 font-light">
              {action}
            </button>
          ))}
        </div>
      </div>

      {/* Input */}
      <div className="px-4 md:px-8 py-4 border-t border-border bg-card">
        <div className="max-w-3xl mx-auto flex gap-3">
          <Input value={inputValue} onChange={e => setInputValue(e.target.value)} onKeyDown={handleKeyDown} placeholder="How may I assist you..." className="flex-1 bg-background border-border text-sm font-light" disabled={loading} />
          <Button onClick={handleSend} disabled={loading || !inputValue.trim()} className="bg-primary text-primary-foreground hover:bg-primary/90 px-6">
            <FiSend className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}

function StaffDashboard({
  requests,
  onRefresh,
  onUpdateStatus,
  refreshLoading,
  managerResponse,
  sampleMode
}: {
  requests: GuestRequest[]
  onRefresh: () => void
  onUpdateStatus: (id: string, status: 'pending' | 'in_progress' | 'completed') => void
  refreshLoading: boolean
  managerResponse: Record<string, unknown> | null
  sampleMode: boolean
}) {
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedRequest, setSelectedRequest] = useState<GuestRequest | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [kbOpen, setKbOpen] = useState(false)

  const displayRequests = sampleMode && requests.length === 0 ? SAMPLE_REQUESTS : requests

  const categories = ['all', 'housekeeping', 'dining', 'maintenance', 'transport', 'spa', 'special']

  const filtered = displayRequests.filter(r => {
    const matchCat = categoryFilter === 'all' || (r.category ?? '').toLowerCase() === categoryFilter
    const matchStatus = statusFilter === 'all' || r.status === statusFilter
    return matchCat && matchStatus
  })

  const pendingCount = displayRequests.filter(r => r.status === 'pending').length
  const inProgressCount = displayRequests.filter(r => r.status === 'in_progress').length
  const completedCount = displayRequests.filter(r => r.status === 'completed').length
  const highPriorityCount = displayRequests.filter(r => (r.priority ?? '').toLowerCase() === 'high').length

  const summary = managerResponse?.summary as Record<string, unknown> | undefined
  const coordFlags = managerResponse?.coordination_flags as string | undefined
  const recOrder = managerResponse?.recommended_order as string | undefined

  const openDetail = (req: GuestRequest) => {
    setSelectedRequest(req)
    setDetailOpen(true)
  }

  return (
    <div className="h-[calc(100vh-120px)] flex flex-col">
      <ScrollArea className="flex-1">
        <div className="p-4 md:p-8 space-y-6 max-w-6xl mx-auto">
          {/* Stats Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="border border-border bg-card">
              <CardContent className="p-4 text-center">
                <p className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground mb-1">Total Requests</p>
                <p className="font-serif text-2xl font-light">{summary?.total_requests ?? displayRequests.length}</p>
              </CardContent>
            </Card>
            <Card className="border border-border bg-card">
              <CardContent className="p-4 text-center">
                <p className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground mb-1">Pending</p>
                <p className="font-serif text-2xl font-light text-amber-600">{summary?.pending_count ?? pendingCount}</p>
              </CardContent>
            </Card>
            <Card className="border border-border bg-card">
              <CardContent className="p-4 text-center">
                <p className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground mb-1">High Priority</p>
                <p className="font-serif text-2xl font-light text-red-600">{summary?.high_priority_count ?? highPriorityCount}</p>
              </CardContent>
            </Card>
            <Card className="border border-border bg-card">
              <CardContent className="p-4 text-center">
                <p className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground mb-1">Completed</p>
                <p className="font-serif text-2xl font-light text-green-600">{completedCount}</p>
              </CardContent>
            </Card>
          </div>

          {/* Manager Insights */}
          {managerResponse && (
            <div className="space-y-3">
              {(summary?.categories_breakdown) && (
                <Card className="border border-border bg-card">
                  <CardContent className="p-4">
                    <h4 className="font-serif text-xs tracking-[0.15em] uppercase text-muted-foreground mb-2">Categories Breakdown</h4>
                    <div className="text-sm font-light">{renderMarkdown(String(summary.categories_breakdown))}</div>
                  </CardContent>
                </Card>
              )}
              {coordFlags && (
                <Card className="border border-border bg-card">
                  <CardContent className="p-4">
                    <h4 className="font-serif text-xs tracking-[0.15em] uppercase text-muted-foreground mb-2 flex items-center gap-2">
                      <FiAlertCircle className="w-3.5 h-3.5 text-amber-500" />
                      Coordination Flags
                    </h4>
                    <div className="text-sm font-light">{renderMarkdown(coordFlags)}</div>
                  </CardContent>
                </Card>
              )}
              {recOrder && (
                <Card className="border border-border bg-card">
                  <CardContent className="p-4">
                    <h4 className="font-serif text-xs tracking-[0.15em] uppercase text-muted-foreground mb-2">Recommended Fulfillment Order</h4>
                    <div className="text-sm font-light">{renderMarkdown(recOrder)}</div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Filters and Refresh */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {categories.map(cat => (
                <button key={cat} onClick={() => setCategoryFilter(cat)} className={cn('text-[10px] tracking-[0.15em] uppercase px-4 py-2 border transition-all duration-300 font-light', categoryFilter === cat ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:text-foreground hover:border-primary/40')}>
                  {cat === 'all' ? 'All' : cat}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[140px] bg-card border-border text-xs tracking-wider">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={onRefresh} disabled={refreshLoading} variant="outline" className="tracking-widest text-[10px] uppercase border-border">
                {refreshLoading ? (
                  <FiRefreshCw className="w-3.5 h-3.5 animate-spin mr-2" />
                ) : (
                  <FiRefreshCw className="w-3.5 h-3.5 mr-2" />
                )}
                Refresh
              </Button>
            </div>
          </div>

          {/* Request Cards */}
          {filtered.length === 0 ? (
            <div className="text-center py-20">
              <div className="w-16 h-16 mx-auto mb-4 flex items-center justify-center border border-border text-muted-foreground">
                <BsClipboard2Check className="w-7 h-7" />
              </div>
              <h3 className="font-serif text-lg tracking-wider font-light mb-2">No Requests Found</h3>
              <p className="text-muted-foreground text-xs tracking-wider font-light">
                {categoryFilter !== 'all' || statusFilter !== 'all' ? 'Try adjusting your filters' : 'All clear. No pending guest requests at this time.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map(req => (
                <Card key={req.id} className="border border-border bg-card hover:shadow-md transition-all duration-300 cursor-pointer" onClick={() => openDetail(req)}>
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className={cn('w-2 h-2 flex-shrink-0', getPriorityDot(req.priority))} />
                        <span className="text-sm font-light">{req.guest_name || 'Guest'}</span>
                      </div>
                      <Badge variant="outline" className={cn('text-[9px] tracking-wider uppercase', getCategoryColor(req.category))}>
                        {req.category || 'general'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground font-light leading-relaxed mb-3 line-clamp-2">{req.request_description}</p>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                        <FiMapPin className="w-3 h-3" />
                        <span className="font-light">Room {req.room_number || '---'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className={cn('text-[9px] tracking-wider uppercase', getPriorityColor(req.priority))}>
                          {req.priority || 'normal'}
                        </Badge>
                        <Badge variant="outline" className="text-[9px] tracking-wider uppercase">
                          {getStatusLabel(req.status)}
                        </Badge>
                      </div>
                    </div>
                    {req.timestamp && (
                      <div className="flex items-center gap-1 mt-2 text-[10px] text-muted-foreground/60">
                        <FiClock className="w-3 h-3" />
                        <span className="font-light">{formatTimestamp(req.timestamp)}</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Knowledge Base Section */}
          <div className="pt-4">
            <button onClick={() => setKbOpen(!kbOpen)} className="flex items-center gap-3 text-muted-foreground hover:text-foreground transition-colors w-full">
              <FiDatabase className="w-4 h-4" />
              <span className="text-xs tracking-[0.15em] uppercase font-light">Knowledge Base Management</span>
              {kbOpen ? <FiChevronUp className="w-4 h-4 ml-auto" /> : <FiChevronDown className="w-4 h-4 ml-auto" />}
            </button>
            {kbOpen && (
              <div className="mt-4 border border-border p-6 bg-card">
                <KnowledgeBaseUpload ragId={RAG_ID} />
              </div>
            )}
          </div>
        </div>
      </ScrollArea>

      {/* Request Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg tracking-wider font-light">Request Detail</DialogTitle>
            <DialogDescription className="text-xs tracking-wider">
              {selectedRequest?.guest_name ?? 'Guest'} {selectedRequest?.room_number ? `- Room ${selectedRequest.room_number}` : ''}
            </DialogDescription>
          </DialogHeader>
          {selectedRequest && (
            <div className="space-y-4 py-2">
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className={cn('text-[10px] tracking-wider uppercase', getCategoryColor(selectedRequest.category))}>
                  {selectedRequest.category}
                </Badge>
                <Badge variant="outline" className={cn('text-[10px] tracking-wider uppercase', getPriorityColor(selectedRequest.priority))}>
                  {selectedRequest.priority}
                </Badge>
                <Badge variant="outline" className="text-[10px] tracking-wider uppercase">
                  {getStatusLabel(selectedRequest.status)}
                </Badge>
              </div>

              <div>
                <Label className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground">Description</Label>
                <p className="text-sm font-light mt-1 leading-relaxed">{selectedRequest.request_description}</p>
              </div>

              {selectedRequest.staff_notes && (
                <div>
                  <Label className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground">Staff Notes</Label>
                  <p className="text-sm font-light mt-1 leading-relaxed">{selectedRequest.staff_notes}</p>
                </div>
              )}

              {selectedRequest.timestamp && (
                <div>
                  <Label className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground">Logged At</Label>
                  <p className="text-sm font-light mt-1">{formatTimestamp(selectedRequest.timestamp)}</p>
                </div>
              )}

              <div>
                <Label className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground">Source</Label>
                <p className="text-sm font-light mt-1 capitalize">{selectedRequest.source?.replace(/-/g, ' ') ?? 'Unknown'}</p>
              </div>

              <Separator />

              <div>
                <Label className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground mb-2 block">Update Status</Label>
                <Select value={selectedRequest.status} onValueChange={(v) => { onUpdateStatus(selectedRequest.id, v as 'pending' | 'in_progress' | 'completed'); setSelectedRequest(prev => prev ? { ...prev, status: v as 'pending' | 'in_progress' | 'completed' } : null) }}>
                  <SelectTrigger className="bg-card border-border text-xs tracking-wider">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailOpen(false)} className="tracking-widest text-[10px] uppercase">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// --- Agent Info Panel ---
function AgentInfoPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: PRE_ARRIVAL_AGENT_ID, name: 'Pre-Arrival Preferences', purpose: 'Processes guest preferences and generates staff action items' },
    { id: IN_STAY_AGENT_ID, name: 'In-Stay Concierge', purpose: 'Handles real-time guest requests and recommendations' },
    { id: REQUEST_MANAGER_AGENT_ID, name: 'Request Manager', purpose: 'Categorizes and prioritizes all guest requests for staff' }
  ]

  return (
    <div className="border-t border-border bg-card px-4 md:px-8 py-3">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center gap-4">
        <span className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground font-light">Agents</span>
        {agents.map(agent => (
          <div key={agent.id} className="flex items-center gap-2" title={agent.purpose}>
            <div className={cn('w-1.5 h-1.5', activeAgentId === agent.id ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30')} />
            <span className={cn('text-[10px] tracking-wider font-light', activeAgentId === agent.id ? 'text-foreground' : 'text-muted-foreground')}>
              {agent.name}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// --- Main Page ---
export default function Page() {
  const [activeTab, setActiveTab] = useState('welcome')
  const [sampleMode, setSampleMode] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Session
  const [sessionId] = useState(() => generateUUID())

  // Pre-arrival
  const [preArrivalLoading, setPreArrivalLoading] = useState(false)
  const [preArrivalConfirmation, setPreArrivalConfirmation] = useState<PreArrivalResponse | null>(null)
  const [preArrivalError, setPreArrivalError] = useState<string | null>(null)

  // Chat
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatLoading, setChatLoading] = useState(false)
  const [guestName, setGuestName] = useState('')
  const [guestRoom, setGuestRoom] = useState('')

  // Requests
  const [requests, setRequests] = useState<GuestRequest[]>([])

  // Staff Dashboard
  const [refreshLoading, setRefreshLoading] = useState(false)
  const [managerResponse, setManagerResponse] = useState<Record<string, unknown> | null>(null)

  // Pre-arrival submission
  const handlePreArrivalSubmit = useCallback(async (form: PreArrivalForm) => {
    setPreArrivalLoading(true)
    setPreArrivalError(null)
    setActiveAgentId(PRE_ARRIVAL_AGENT_ID)
    setGuestName(form.guestName)
    setGuestRoom(form.roomNumber)

    const message = `Guest Pre-Arrival Preferences:
Guest Name: ${form.guestName}
Room Number: ${form.roomNumber}
Bed Type: ${form.bedType || 'No preference'}
Floor Preference: ${form.floorPreference || 'No preference'}
View: ${form.view || 'No preference'}
Pillow Type: ${form.pillowType || 'No preference'}
Linen Preferences: ${form.linenPreferences.length > 0 ? form.linenPreferences.join(', ') : 'None'}
Dietary Restrictions: ${form.dietaryRestrictions.length > 0 ? form.dietaryRestrictions.join(', ') : 'None'}
Breakfast Time: ${form.breakfastTime || 'No preference'}
Occasion Type: ${form.occasionType || 'None'}
Occasion Date: ${form.occasionDate || 'N/A'}
Special Notes: ${form.specialNotes || 'None'}
Estimated Arrival: ${form.arrivalTime || 'Not specified'}
Transport Needs: ${form.transportNeeds || 'None'}`

    try {
      const result = await callAIAgent(message, PRE_ARRIVAL_AGENT_ID, { session_id: sessionId })
      if (result.success) {
        const data = parseAgentResult(result?.response?.result)
        const confirmation: PreArrivalResponse = {
          guest_name: (data?.guest_name as string) ?? form.guestName,
          confirmation_summary: (data?.confirmation_summary as string) ?? (result?.response?.message as string) ?? '',
          staff_actions: Array.isArray(data?.staff_actions) ? data.staff_actions as StaffAction[] : [],
          special_notes: (data?.special_notes as string) ?? '',
          occasion_suggestions: (data?.occasion_suggestions as string) ?? ''
        }
        setPreArrivalConfirmation(confirmation)

        // Convert staff actions to guest requests
        if (Array.isArray(confirmation.staff_actions)) {
          const newRequests: GuestRequest[] = confirmation.staff_actions.map((action, idx) => ({
            id: `pa-${Date.now()}-${idx}`,
            guest_name: form.guestName,
            room_number: form.roomNumber,
            category: action?.category ?? 'general',
            request_description: action?.action ?? '',
            priority: action?.priority ?? 'medium',
            status: 'pending' as const,
            timestamp: new Date().toISOString(),
            staff_notes: action?.notes ?? '',
            source: 'pre-arrival' as const
          }))
          setRequests(prev => [...prev, ...newRequests])
        }
      } else {
        setPreArrivalError('Unable to process preferences. Please try again.')
      }
    } catch (err) {
      setPreArrivalError('An error occurred. Please try again.')
    } finally {
      setPreArrivalLoading(false)
      setActiveAgentId(null)
    }
  }, [sessionId])

  // Chat send
  const handleChatSend = useCallback(async (msg: string) => {
    const userMessage: ChatMessage = {
      id: generateUUID(),
      role: 'guest',
      content: msg,
      timestamp: new Date().toISOString()
    }
    setChatMessages(prev => [...prev, userMessage])
    setChatLoading(true)
    setActiveAgentId(IN_STAY_AGENT_ID)

    const contextMsg = guestName ? `[Guest: ${guestName}, Room: ${guestRoom || 'N/A'}] ${msg}` : msg

    try {
      const result = await callAIAgent(contextMsg, IN_STAY_AGENT_ID, { session_id: sessionId })
      if (result.success) {
        const data = parseAgentResult(result?.response?.result)
        const responseText = (data?.message as string) ?? (result?.response?.message as string) ?? 'Thank you for your request. I will look into this for you.'

        const conciergeMessage: ChatMessage = {
          id: generateUUID(),
          role: 'concierge',
          content: responseText,
          timestamp: new Date().toISOString()
        }
        setChatMessages(prev => [...prev, conciergeMessage])

        // Check for logged request
        const loggedReq = data?.logged_request as Record<string, unknown> | undefined
        if (loggedReq?.has_request === true || loggedReq?.has_request === 'true') {
          const newRequest: GuestRequest = {
            id: `chat-${Date.now()}`,
            guest_name: guestName || 'Guest',
            room_number: guestRoom || (loggedReq?.guest_room as string) ?? '',
            category: (loggedReq?.category as string) ?? 'general',
            request_description: (loggedReq?.description as string) ?? msg,
            priority: (loggedReq?.priority as string) ?? 'medium',
            status: 'pending',
            timestamp: new Date().toISOString(),
            staff_notes: '',
            source: 'chat'
          }
          setRequests(prev => [...prev, newRequest])
        }
      } else {
        const errorMsg: ChatMessage = {
          id: generateUUID(),
          role: 'concierge',
          content: 'I apologize for the inconvenience. I am experiencing a brief interruption. Please try again momentarily.',
          timestamp: new Date().toISOString()
        }
        setChatMessages(prev => [...prev, errorMsg])
      }
    } catch (err) {
      const errorMsg: ChatMessage = {
        id: generateUUID(),
        role: 'concierge',
        content: 'I apologize, but I am unable to process your request at this time. Please try again shortly.',
        timestamp: new Date().toISOString()
      }
      setChatMessages(prev => [...prev, errorMsg])
    } finally {
      setChatLoading(false)
      setActiveAgentId(null)
    }
  }, [guestName, guestRoom, sessionId])

  // Refresh requests via manager agent
  const handleRefreshRequests = useCallback(async () => {
    setRefreshLoading(true)
    setActiveAgentId(REQUEST_MANAGER_AGENT_ID)

    const requestSummary = requests.length > 0
      ? `Current guest requests:\n${requests.map(r => `- [${r.priority}] ${r.category}: ${r.request_description} (Guest: ${r.guest_name}, Room: ${r.room_number}, Status: ${r.status})`).join('\n')}`
      : 'No current guest requests logged. Please provide an overview and check for any pending items.'

    try {
      const result = await callAIAgent(requestSummary, REQUEST_MANAGER_AGENT_ID, { session_id: sessionId })
      if (result.success) {
        const data = parseAgentResult(result?.response?.result)
        setManagerResponse(data)

        // Merge categorized requests from manager
        const categorized = data?.categorized_requests
        if (Array.isArray(categorized) && categorized.length > 0) {
          const managerRequests: GuestRequest[] = categorized.map((req: Record<string, unknown>) => ({
            id: (req?.id as string) ?? `mgr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            guest_name: (req?.guest_name as string) ?? 'Guest',
            room_number: (req?.room_number as string) ?? '',
            category: (req?.category as string) ?? 'general',
            request_description: (req?.request_description as string) ?? '',
            priority: (req?.priority as string) ?? 'medium',
            status: ((req?.status as string) ?? 'pending').replace(/-/g, '_') as 'pending' | 'in_progress' | 'completed',
            timestamp: (req?.timestamp as string) ?? new Date().toISOString(),
            staff_notes: (req?.staff_notes as string) ?? '',
            source: 'manager' as const
          }))
          // Merge by id, avoid duplicates
          setRequests(prev => {
            const existingIds = new Set(prev.map(r => r.id))
            const newOnes = managerRequests.filter(r => !existingIds.has(r.id))
            return [...prev, ...newOnes]
          })
        }
      }
    } catch (err) {
      // Silent fail for refresh
    } finally {
      setRefreshLoading(false)
      setActiveAgentId(null)
    }
  }, [requests, sessionId])

  // Update request status
  const handleUpdateStatus = useCallback((id: string, status: 'pending' | 'in_progress' | 'completed') => {
    setRequests(prev => prev.map(r => r.id === id ? { ...r, status } : r))
  }, [])

  const handleNavigate = (tab: string) => {
    setActiveTab(tab)
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Top Navigation */}
      <header className="border-b border-border bg-card px-4 md:px-8 py-0 flex-shrink-0">
        <div className="max-w-6xl mx-auto flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <RiHotelLine className="w-5 h-5 text-primary" />
            <h1 className="font-serif text-lg tracking-[0.15em] font-light">Grand Luxe</h1>
          </div>

          {/* Tabs */}
          <nav className="hidden md:flex items-center gap-1">
            {[
              { value: 'welcome', label: 'Welcome' },
              { value: 'pre-arrival', label: 'Pre-Arrival' },
              { value: 'concierge', label: 'Concierge Chat' },
              { value: 'dashboard', label: 'Staff Dashboard' }
            ].map(tab => (
              <button key={tab.value} onClick={() => setActiveTab(tab.value)} className={cn('px-4 py-5 text-[10px] tracking-[0.2em] uppercase font-light transition-all duration-300 border-b-2', activeTab === tab.value ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Right Side */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-[10px] tracking-[0.15em] uppercase text-muted-foreground font-light cursor-pointer">
                Sample Data
              </Label>
              <Switch id="sample-toggle" checked={sampleMode} onCheckedChange={setSampleMode} />
            </div>
          </div>
        </div>

        {/* Mobile Tab Nav */}
        <div className="md:hidden flex overflow-x-auto gap-1 pb-2">
          {[
            { value: 'welcome', label: 'Welcome' },
            { value: 'pre-arrival', label: 'Pre-Arrival' },
            { value: 'concierge', label: 'Chat' },
            { value: 'dashboard', label: 'Dashboard' }
          ].map(tab => (
            <button key={tab.value} onClick={() => setActiveTab(tab.value)} className={cn('px-3 py-2 text-[10px] tracking-[0.15em] uppercase font-light transition-all duration-300 flex-shrink-0 border-b-2', activeTab === tab.value ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground')}>
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-hidden">
        {activeTab === 'welcome' && (
          <WelcomeScreen onNavigate={handleNavigate} />
        )}

        {activeTab === 'pre-arrival' && (
          <PreArrivalScreen
            onSubmit={handlePreArrivalSubmit}
            loading={preArrivalLoading}
            confirmation={preArrivalConfirmation}
            onBack={() => {
              setPreArrivalConfirmation(null)
              setActiveTab('welcome')
            }}
            sampleMode={sampleMode}
          />
        )}

        {activeTab === 'concierge' && (
          <ConciergeChat
            messages={chatMessages}
            onSend={handleChatSend}
            loading={chatLoading}
            sampleMode={sampleMode}
          />
        )}

        {activeTab === 'dashboard' && (
          <StaffDashboard
            requests={requests}
            onRefresh={handleRefreshRequests}
            onUpdateStatus={handleUpdateStatus}
            refreshLoading={refreshLoading}
            managerResponse={managerResponse}
            sampleMode={sampleMode}
          />
        )}

        {/* Error display for pre-arrival */}
        {preArrivalError && activeTab === 'pre-arrival' && (
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 bg-destructive text-destructive-foreground px-6 py-3 border border-destructive/50 shadow-lg z-50">
            <div className="flex items-center gap-2 text-xs tracking-wider">
              <FiAlertCircle className="w-4 h-4" />
              <span className="font-light">{preArrivalError}</span>
              <button onClick={() => setPreArrivalError(null)} className="ml-4">
                <FiX className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Agent Info Footer */}
      <AgentInfoPanel activeAgentId={activeAgentId} />
    </div>
  )
}
