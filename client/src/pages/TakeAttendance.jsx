import { useCallback, useEffect, useMemo, useState } from 'react';
import { IcChevronLeft, IcChevronRight, IcSearch } from '../components/icons.jsx';
import { api } from '../lib/api.js';
import { useFetch, useSessionState } from '../lib/hooks.js';
import { addDays, formatEth, formatGreg, monthRange, todayIso } from '../lib/ethiopian.js';
import { GENDER_LONG, STATUS, STATUSES } from '../lib/constants.js';
import { Avatar, Empty, PageHead, Ring, Skeleton } from '../components/ui.jsx';
import { useConfirm, useToast } from '../components/feedback.jsx';
import EthDatePicker from '../components/EthDatePicker.jsx';

const DOT = { present: 'var(--present)', absent: 'var(--absent)', late: 'var(--late)', excused: 'var(--excused)' };
const clock = (ts) => new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export default function TakeAttendance() {
  const toast = useToast();
  const confirm = useConfirm();
  const [date, setDate] = useSessionState('takeDate', todayIso());
  const [group, setGroup] = useSessionState('takeGroup', '');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pending, setPending] = useState(0);
  const [busy, setBusy] = useState(false);
  const [markedDates, setMarkedDates] = useState(new Set());

  const membersQ = useFetch('/api/members');
  const dayQ = useFetch(`/api/attendance?date=${date}`);
  const marks = dayQ.data?.marks || {};
  const day = dayQ.data?.day || null;
  const today = dayQ.data?.today || todayIso(); // the server's "today" wins

  // What can be done on this date (the server enforces the same rules).
  const isFuture = date > today;
  const submitted = !!day?.submitted_at;
  const editable = !isFuture && !submitted && (date === today || !!day);
  const hasRecords = Object.keys(marks).length > 0;

  const members = useMemo(() => (membersQ.data || []).filter((m) => m.active), [membersQ.data]);
  const groups = useMemo(() => [...new Set(members.map((m) => m.group_name))], [members]);
  const inGroup = useMemo(() => members.filter((m) => !group || m.group_name === group), [members, group]);

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, late: 0, excused: 0, unmarked: 0 };
    inGroup.forEach((m) => c[marks[m.id] || 'unmarked']++);
    return c;
  }, [inGroup, marks]);
  const markedCount = inGroup.length - counts.unmarked;
  // Submitting needs every active member marked, whatever group is being viewed.
  const leftToMark = members.filter((m) => !marks[m.id]).length;

  const visible = inGroup.filter((m) => {
    if (filter === 'unmarked' && marks[m.id]) return false;
    if (STATUSES.includes(filter) && marks[m.id] !== filter) return false;
    return !search || m.full_name.includes(search.trim()) || (m.phone || '').includes(search.trim());
  });

  const loadMarkedDates = useCallback(({ year, month }) => {
    const { from, to } = monthRange(year, month);
    api
      .get(`/api/sessions?from=${from}&to=${to}`)
      .then((rows) => setMarkedDates((prev) => new Set([...prev, ...rows.map((r) => r.date)])))
      .catch(() => {});
  }, []);

  useEffect(() => setFilter('all'), [date]);

  const setMarks = (fn) => dayQ.setData((d) => ({ ...d, marks: fn({ ...(d?.marks || {}) }) }));

  async function save(records) {
    if (!editable) return false;
    const before = Object.fromEntries(records.map((r) => [r.member_id, marks[r.member_id]]));
    setMarks((next) => {
      records.forEach((r) => (r.status ? (next[r.member_id] = r.status) : delete next[r.member_id]));
      return next;
    });
    setPending((p) => p + 1);
    try {
      await api.put('/api/attendance', { date, records });
      setMarkedDates((s) => new Set(s).add(date));
      if (!day) dayQ.setData((d) => ({ ...d, day: { submitted_at: null } }));
      return true;
    } catch (err) {
      setMarks((next) => {
        Object.entries(before).forEach(([id, s]) => (s ? (next[id] = s) : delete next[id]));
        return next;
      });
      toast(`አልተቀመጠም፦ ${err.message}`, 'error');
      dayQ.reload(); // the day may have been submitted from another device
      return false;
    } finally {
      setPending((p) => p - 1);
    }
  }

  const toggle = (id, status) => save([{ member_id: id, status: marks[id] === status ? null : status }]);

  async function bulk(status) {
    const records = inGroup.filter((m) => !marks[m.id]).map((m) => ({ member_id: m.id, status }));
    if (!records.length) return toast('ሁሉም አባላት አስቀድመው ተመዝግበዋል');
    const ok = await confirm({
      title: `${records.length} አባላትን "${STATUS[status].label}" ብለው ይመዝግቡ?`,
      message: 'ይህ ምልክት ያልተደረገባቸውን አባላት ብቻ ይመለከታል። በኋላ በየግል ማስተካከል ይችላሉ።',
      confirmLabel: 'አዎ፣ መዝግብ',
    });
    if (ok && (await save(records))) toast(`${records.length} አባላት ተመዝግበዋል`);
  }

  async function submit() {
    setBusy(true);
    try {
      const r = await api.post(`/api/attendance/${date}/submit`);
      dayQ.setData((d) => ({ ...d, day: r.day }));
      toast('ክትትሉ ገብቷል');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function reopen() {
    setBusy(true);
    try {
      const r = await api.post(`/api/attendance/${date}/edit`);
      dayQ.setData((d) => ({ ...d, day: r.day }));
      toast('ማስተካከል ይችላሉ፤ ሲጨርሱ ዳግም ያስገቡ');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const loading = membersQ.loading || (dayQ.loading && !dayQ.data);
  const showList = editable || hasRecords;

  return (
    <>
      <PageHead
        eyebrow="ክትትል መያዝ"
        title="የዕለቱ ክትትል"
        actions={
          editable && (
            <>
              <button className="btn" onClick={() => bulk('present')}>
                ቀሪዎቹን ተገኝ አድርግ
              </button>
              <button className="btn" onClick={() => bulk('absent')}>
                ቀሪዎቹን ቀሪ አድርግ
              </button>
            </>
          )
        }
      >
        ክትትል የሚያዘው በዕለቱ ብቻ ነው። ሁሉንም አባላት ከመዘገቡ በኋላ "አስገባ" ይጫኑ።
      </PageHead>

      <div className="card day-card">
        <div className="day-nav">
          <button className="icon-btn bordered" onClick={() => setDate(addDays(date, -1))} aria-label="ያለፈው ቀን">
            <IcChevronLeft size={19} />
          </button>
          <div style={{ position: 'relative' }}>
            <div className="day-title">{formatEth(date, { weekday: true })}</div>
            <div className="day-sub">
              <span>{formatGreg(date)}</span>
              <button className="btn btn-sm" onClick={() => setPickerOpen((o) => !o)}>
                ቀን ቀይር
              </button>
              {date !== today && (
                <button className="btn btn-sm btn-ghost" onClick={() => setDate(today)}>
                  ወደ ዛሬ
                </button>
              )}
            </div>
            {pickerOpen && (
              <EthDatePicker
                value={date}
                max={today}
                marked={markedDates}
                onMonthChange={loadMarkedDates}
                onChange={(d) => {
                  setDate(d);
                  setPickerOpen(false);
                }}
                onClose={() => setPickerOpen(false)}
              />
            )}
          </div>
          <button
            className="icon-btn bordered"
            onClick={() => setDate(addDays(date, 1))}
            disabled={date >= today}
            aria-label="የሚቀጥለው ቀን"
          >
            <IcChevronRight size={19} />
          </button>
        </div>

        {!loading && showList && (
          <div className="day-progress">
            <Ring value={markedCount} total={inGroup.length} color={submitted ? 'var(--present)' : 'var(--brand)'} />
            <div className="day-progress-text">
              <b className="num">
                {markedCount} / {inGroup.length} ተመዝግበዋል
              </b>
              {submitted ? (
                <span>
                  ገብቷል · {clock(day.submitted_at)}
                  {day.submitted_by_name && ` · ${day.submitted_by_name}`}
                </span>
              ) : editable ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span className={`save-dot ${pending > 0 ? 'saving' : ''}`} />
                  {pending > 0 ? 'በማስቀመጥ ላይ…' : 'ረቂቅ ተቀምጧል፤ ገና አልገባም'}
                </span>
              ) : null}
            </div>
            {submitted && (
              <button className="btn" onClick={reopen} disabled={busy}>
                አስተካክል
              </button>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="card" style={{ padding: 16, display: 'grid', gap: 10 }}>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} h={52} />
          ))}
        </div>
      ) : !showList ? (
        <div className="card">
          {isFuture ? (
            <Empty title="ይህ ቀን ገና አልደረሰም">ክትትል መያዝ የሚቻለው በዕለቱ ብቻ ነው።</Empty>
          ) : (
            <Empty title="በዚህ ቀን ክትትል አልተያዘም">ያለፈ ቀን ክትትል መጀመር አይቻልም።</Empty>
          )}
        </div>
      ) : (
        <>
          {submitted && (
            <div className="notice">
              ይህ ክትትል ገብቷል፤ መቀየር አይቻልም። ለማስተካከል <b>አስተካክል</b> ይጫኑ።
            </div>
          )}

          <div className="filters">
            <Chip on={filter === 'all'} onClick={() => setFilter('all')} count={inGroup.length}>
              ሁሉም
            </Chip>
            <Chip on={filter === 'unmarked'} onClick={() => setFilter('unmarked')} count={counts.unmarked} dot="var(--line-strong)">
              ያልተመዘገቡ
            </Chip>
            {STATUSES.map((s) => (
              <Chip key={s} on={filter === s} onClick={() => setFilter(s)} count={counts[s]} dot={DOT[s]}>
                {STATUS[s].label}
              </Chip>
            ))}
          </div>

          <div className="toolbar">
            <div className="input-icon grow">
              <IcSearch size={17} />
              <input className="input" type="search" placeholder="በስም ወይም በስልክ ይፈልጉ…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            {groups.length > 1 && (
              <select className="select" style={{ width: 'auto' }} value={group} onChange={(e) => setGroup(e.target.value)}>
                <option value="">ሁሉም ክፍሎች</option>
                {groups.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            )}
          </div>

          <div className={`card ${editable ? '' : 'locked'}`}>
            {visible.length ? (
              <ul className="roll">
                {visible.map((m) => {
                  const st = marks[m.id];
                  return (
                    <li key={m.id} className={st ? `st-${st}` : ''}>
                      <span className="idx">{inGroup.indexOf(m) + 1}</span>
                      <Avatar name={m.full_name} status={st} seed={m.id} />
                      <div style={{ minWidth: 0 }}>
                        <div className="person-name">{m.full_name}</div>
                        <div className="person-sub">
                          {GENDER_LONG[m.gender]}
                          {groups.length > 1 && ` · ${m.group_name}`}
                        </div>
                      </div>
                      <div className="seg" role="group" aria-label={`${m.full_name} — ሁኔታ`}>
                        {STATUSES.map((s) => (
                          <button
                            key={s}
                            className={`s-${s} ${st === s ? 'on' : ''}`}
                            aria-pressed={st === s}
                            disabled={!editable}
                            onClick={() => toggle(m.id, s)}
                          >
                            {STATUS[s].short}
                          </button>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty title="ምንም አባል አልተገኘም">
                {members.length ? 'ፍለጋውን ወይም ማጣሪያውን ይቀይሩ።' : 'መጀመሪያ በ"አባላት" ገጽ አባላትን ይመዝግቡ።'}
              </Empty>
            )}
          </div>

          {editable && members.length > 0 && (
            <div className="submit-bar">
              <span className="num">
                {leftToMark ? `${leftToMark} አባላት ገና አልተመዘገቡም` : 'ሁሉም አባላት ተመዝግበዋል'}
              </span>
              <button className="btn btn-primary" onClick={submit} disabled={leftToMark > 0 || pending > 0 || busy}>
                አስገባ
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}

function Chip({ on, onClick, count, dot, children }) {
  return (
    <button className={`chip ${on ? 'on' : ''}`} onClick={onClick}>
      {dot && <span className="dot" style={{ background: dot }} />}
      {children}
      <span className="count">{count}</span>
    </button>
  );
}
