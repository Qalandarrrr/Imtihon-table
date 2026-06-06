const { useState, useEffect, useMemo, useCallback } = React;

/* ─── Helpers ────────────────────────────────────────── */
function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getInitials(name) {
  return String(name || '').slice(0, 2).toUpperCase() || '??';
}

function highlightText(text, query) {
  if (!query) return <span>{text}</span>;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = String(text).split(new RegExp(`(${escaped})`, 'gi'));
  return (
    <span>
      {parts.map((p, i) =>
        p.toLowerCase() === query.toLowerCase()
          ? <mark key={i} className="hl">{p}</mark>
          : p
      )}
    </span>
  );
}

function readURLParams() {
  const p = new URLSearchParams(window.location.search);
  return {
    page:     parseInt(p.get('page') || '1') || 1,
    perPage:  [10,15,20].includes(parseInt(p.get('perPage'))) ? parseInt(p.get('perPage')) : 10,
    search:   p.get('search') || '',
    country:  p.get('country') || '',
    ageStart: p.get('ageStart') || '',
    ageEnd:   p.get('ageEnd') || '',
    sort:     p.get('sort') || '', // '' | 'asc' | 'desc'
  };
}

function writeURLParams(state) {
  const p = new URLSearchParams();
  if (state.page > 1)       p.set('page', state.page);
  if (state.perPage !== 10) p.set('perPage', state.perPage);
  if (state.search)         p.set('search', state.search);
  if (state.country)        p.set('country', state.country);
  if (state.ageStart)       p.set('ageStart', state.ageStart);
  if (state.ageEnd)         p.set('ageEnd', state.ageEnd);
  if (state.sort)           p.set('sort', state.sort);
  const str = p.toString();
  window.history.replaceState(null, '', str ? '?' + str : window.location.pathname);
}

/* ─── Icons ──────────────────────────────────────────── */
const IconSearch = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
  </svg>
);
const IconFilter = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
  </svg>
);
const IconX = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
    <path d="M18 6 6 18M6 6l12 12"/>
  </svg>
);
const IconClear = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3 3l18 18M19 6H5l5 9.46V19l4 2v-5.54"/>
  </svg>
);
const IconChevLeft = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="m15 18-6-6 6-6"/>
  </svg>
);
const IconChevRight = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="m9 18 6-6-6-6"/>
  </svg>
);
const IconEmpty = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="11" cy="11" r="8"/>
    <path d="m21 21-4.35-4.35"/>
    <path d="M8 11h6M11 8v6"/>
  </svg>
);
const IconAscInactive = () => (
  <svg className="sort-icon" viewBox="0 0 10 7" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M5 1L1 6h8L5 1z" strokeLinejoin="round"/>
  </svg>
);
const IconDescInactive = () => (
  <svg className="sort-icon" viewBox="0 0 10 7" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M5 6L1 1h8L5 6z" strokeLinejoin="round"/>
  </svg>
);

/* ─── SortIcons Component ───────────────────────────── */
function SortIcons({ dir }) {
  return (
    <span className="sort-icons">
      <svg className={`sort-icon${dir === 'asc' ? ' active' : ''}`} viewBox="0 0 10 7" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M5 1L1 6h8L5 1z" strokeLinejoin="round"/>
      </svg>
      <svg className={`sort-icon${dir === 'desc' ? ' active' : ''}`} viewBox="0 0 10 7" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M5 6L1 1h8L5 6z" strokeLinejoin="round"/>
      </svg>
    </span>
  );
}

/* ─── Skeleton Rows ─────────────────────────────────── */
function SkeletonRows({ count = 8 }) {
  const widths = [[20,90,80,90,40,80,130,100],[20,100,70,90,40,85,140,105],[20,85,90,90,40,95,120,110],[20,92,76,88,40,88,125,108]];
  return Array.from({ length: count }, (_, i) => {
    const w = widths[i % widths.length];
    return (
      <tr key={i} className="skel-row">
        {w.map((width, j) => (
          <td key={j}><div className="skel" style={{ width, height: 13, borderRadius: 6 }} /></td>
        ))}
      </tr>
    );
  });
}

/* ─── Pagination ────────────────────────────────────── */
function Pagination({ current, total, onChange }) {
  if (total <= 1) return null;

  let pages = [];
  if (total <= 7) {
    pages = Array.from({ length: total }, (_, i) => i + 1);
  } else {
    pages = [1];
    if (current > 3) pages.push('...');
    for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) pages.push(i);
    if (current < total - 2) pages.push('...');
    pages.push(total);
  }

  return (
    <div className="pagination">
      <button className="page-btn" onClick={() => onChange(current - 1)} disabled={current === 1}>
        <IconChevLeft />
      </button>
      {pages.map((p, i) =>
        p === '...'
          ? <span key={`e-${i}`} className="page-ellipsis">…</span>
          : (
            <button
              key={p}
              className={`page-btn${p === current ? ' active' : ''}`}
              onClick={() => onChange(p)}
            >
              {p}
            </button>
          )
      )}
      <button className="page-btn" onClick={() => onChange(current + 1)} disabled={current === total}>
        <IconChevRight />
      </button>
    </div>
  );
}

/* ─── Main App ──────────────────────────────────────── */
function App() {
  const init = readURLParams();

  const [allUsers, setAllUsers]     = useState([]);
  const [countries, setCountries]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');

  // filter form state (uncommitted)
  const [searchQ, setSearchQ]       = useState(init.search);
  const [countryVal, setCountryVal] = useState(init.country);
  const [ageStartVal, setAgeStartVal] = useState(init.ageStart);
  const [ageEndVal, setAgeEndVal]   = useState(init.ageEnd);

  // applied filter state
  const [applied, setApplied] = useState({
    search:   init.search,
    country:  init.country,
    ageStart: init.ageStart,
    ageEnd:   init.ageEnd,
  });

  const [sort, setSort]       = useState(init.sort);  // '' | 'asc' | 'desc'
  const [page, setPage]       = useState(init.page);
  const [perPage, setPerPage] = useState(init.perPage);

  /* fetch */
  useEffect(() => {
    fetch('https://dummyjson.com/users?limit=0')
      .then(r => r.json())
      .then(data => {
        const users = data.users.map(u => ({
          id:        u.id,
          username:  u.username,
          firstName: u.firstName,
          birthDate: u.birthDate,
          age:       u.age,
          country:   u.address?.country || '',
          address:   [u.address?.city, u.address?.address].filter(Boolean).join(', '),
          phone:     u.phone,
        }));
        setAllUsers(users);
        setCountries([...new Set(users.map(u => u.country).filter(Boolean))].sort());
        setLoading(false);
      })
      .catch(() => {
        setError("Ma'lumotlarni yuklashda xatolik yuz berdi.");
        setLoading(false);
      });
  }, []);

  /* filter + sort pipeline */
  const filtered = useMemo(() => {
    const q = applied.search.toLowerCase();
    const as = applied.ageStart !== '' ? parseInt(applied.ageStart) : null;
    const ae = applied.ageEnd   !== '' ? parseInt(applied.ageEnd)   : null;

    let result = allUsers.filter(u => {
      if (q && !u.username.toLowerCase().includes(q) && !u.firstName.toLowerCase().includes(q)) return false;
      if (applied.country && u.country !== applied.country) return false;
      if (as !== null && u.age < as) return false;
      if (ae !== null && u.age > ae) return false;
      return true;
    });

    if (sort === 'asc')  result = [...result].sort((a, b) => new Date(a.birthDate) - new Date(b.birthDate));
    if (sort === 'desc') result = [...result].sort((a, b) => new Date(b.birthDate) - new Date(a.birthDate));

    return result;
  }, [allUsers, applied, sort]);

  /* page guard */
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage   = Math.min(page, totalPages);

  const pageData = useMemo(
    () => filtered.slice((safePage - 1) * perPage, safePage * perPage),
    [filtered, safePage, perPage]
  );

  /* write URL whenever state changes */
  useEffect(() => {
    writeURLParams({ page: safePage, perPage, search: applied.search, country: applied.country, ageStart: applied.ageStart, ageEnd: applied.ageEnd, sort });
  }, [safePage, perPage, applied, sort]);

  /* handlers */
  const applyFilter = useCallback(() => {
    setApplied({ search: searchQ, country: countryVal, ageStart: ageStartVal, ageEnd: ageEndVal });
    setPage(1);
  }, [searchQ, countryVal, ageStartVal, ageEndVal]);

  const clearAll = useCallback(() => {
    setSearchQ(''); setCountryVal(''); setAgeStartVal(''); setAgeEndVal('');
    setApplied({ search: '', country: '', ageStart: '', ageEnd: '' });
    setSort('');
    setPage(1);
  }, []);

  const removeChip = useCallback((key) => {
    const next = { ...applied };
    if (key === 'search')  { next.search = '';   setSearchQ(''); }
    if (key === 'country') { next.country = '';  setCountryVal(''); }
    if (key === 'age')     { next.ageStart = ''; next.ageEnd = ''; setAgeStartVal(''); setAgeEndVal(''); }
    if (key === 'sort')    { setSort(''); return; }
    setApplied(next);
    setPage(1);
  }, [applied]);

  const toggleSort = useCallback(() => {
    setSort(s => s === '' ? 'asc' : s === 'asc' ? 'desc' : '');
    setPage(1);
  }, []);

  const handlePerPage = useCallback((val) => {
    setPerPage(parseInt(val));
    setPage(1);
  }, []);

  // search fires on input immediately
  const handleSearchInput = useCallback((val) => {
    setSearchQ(val);
    setApplied(prev => ({ ...prev, search: val }));
    setPage(1);
  }, []);

  /* active chips */
  const chips = [];
  if (applied.search)  chips.push({ key: 'search',  label: `"${applied.search}"` });
  if (applied.country) chips.push({ key: 'country', label: `🌍 ${applied.country}` });
  if (applied.ageStart || applied.ageEnd) chips.push({ key: 'age', label: `Yosh: ${applied.ageStart||'?'}–${applied.ageEnd||'?'}` });
  if (sort)            chips.push({ key: 'sort',    label: sort === 'asc' ? '↑ Kichik yoshdan' : '↓ Katta yoshdan' });

  const startRow = filtered.length ? (safePage - 1) * perPage + 1 : 0;
  const endRow   = Math.min(safePage * perPage, filtered.length);

  return (
    <div className="app-shell">
      {/* Loading overlay */}
      {loading && (
        <div className="loading-overlay">
          <div className="spinner" />
          <p className="loading-text">Ma'lumotlar yuklanmoqda…</p>
        </div>
      )}

      {/* Header */}
      <header className="site-header">
        <div className="header-inner">
          <div className="logo">
            <div className="logo-icon">👥</div>
            <span className="logo-text">Users <span>Directory</span></span>
          </div>
          <div className="header-meta">
            <div className="stat-pill">
              <span className="dot" />
              {loading ? '…' : filtered.length} / {allUsers.length} users
            </div>
          </div>
        </div>
      </header>

      {/* Controls */}
      <div className="controls-zone">
        <div className="controls-inner">
          {/* Search */}
          <div className="control-group stretch">
            <label className="control-label">Qidiruv</label>
            <div className="search-field">
              <span className="icon"><IconSearch /></span>
              <input
                type="text"
                value={searchQ}
                onChange={e => handleSearchInput(e.target.value)}
                placeholder="Username yoki First Name…"
              />
            </div>
          </div>

          {/* Country */}
          <div className="control-group">
            <label className="control-label">Davlat</label>
            <select value={countryVal} onChange={e => setCountryVal(e.target.value)} style={{ minWidth: 160 }}>
              <option value="">Barchasi</option>
              {countries.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Age range */}
          <div className="control-group">
            <label className="control-label">Yosh oralig'i</label>
            <div className="age-row">
              <input
                type="number"
                value={ageStartVal}
                onChange={e => setAgeStartVal(e.target.value)}
                placeholder="11"
                min="0" max="120"
              />
              <span className="age-sep">–</span>
              <input
                type="number"
                value={ageEndVal}
                onChange={e => setAgeEndVal(e.target.value)}
                placeholder="30"
                min="0" max="120"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="control-group">
            <label className="control-label" style={{ visibility: 'hidden' }}>.</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary" onClick={applyFilter}>
                <IconFilter /> Filter
              </button>
              <button className="btn btn-ghost" onClick={clearAll} title="Tozalash">
                <IconClear />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Active filter chips */}
      {chips.length > 0 && (
        <div className="active-filters" style={{ maxWidth: 1400, margin: '0 auto', width: '100%' }}>
          {chips.map(c => (
            <span key={c.key} className="filter-chip" onClick={() => removeChip(c.key)}>
              {c.label}
              <span className="x"><IconX /></span>
            </span>
          ))}
        </div>
      )}

      {/* Main table */}
      <div className="main">
        <div className="table-card">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th className="col-num">#</th>
                  <th>Username</th>
                  <th>First Name</th>
                  <th className="col-sort" onClick={toggleSort}>
                    <div className="th-sort-inner">
                      BirthDate
                      <SortIcons dir={sort} />
                    </div>
                  </th>
                  <th>Age</th>
                  <th>Country</th>
                  <th>Address</th>
                  <th>Phone</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <SkeletonRows count={10} />
                ) : error ? (
                  <tr><td colSpan="8">
                    <div className="empty-state">
                      <div className="empty-icon"><IconEmpty /></div>
                      <h3>Xatolik yuz berdi</h3>
                      <p>{error}</p>
                    </div>
                  </td></tr>
                ) : pageData.length === 0 ? (
                  <tr><td colSpan="8">
                    <div className="empty-state">
                      <div className="empty-icon"><IconEmpty /></div>
                      <h3>Hech narsa topilmadi</h3>
                      <p>Filter yoki qidiruvni o'zgartiring</p>
                    </div>
                  </td></tr>
                ) : (
                  pageData.map((u, i) => (
                    <tr key={u.id}>
                      <td className="td-num">{startRow + i}</td>
                      <td>
                        <div className="user-cell">
                          <div className="avatar">{getInitials(u.username)}</div>
                          <span className="username-text">
                            {highlightText(u.username, applied.search)}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="firstname-text">
                          {highlightText(u.firstName, applied.search)}
                        </span>
                      </td>
                      <td><span className="date-text">{u.birthDate}</span></td>
                      <td><span className="badge badge-age">{u.age}</span></td>
                      <td><span className="badge badge-country">{u.country}</span></td>
                      <td><span className="address-text" title={u.address}>{u.address}</span></td>
                      <td><span className="phone-text">{u.phone}</span></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="table-footer">
            <div className="per-page">
              Ko'rsatish:
              <select value={perPage} onChange={e => handlePerPage(e.target.value)}>
                <option value="10">10 ta</option>
                <option value="15">15 ta</option>
                <option value="20">20 ta</option>
              </select>
            </div>

            <div className="page-info">
              {filtered.length > 0
                ? <><strong>{startRow}–{endRow}</strong> / {filtered.length} ta</>
                : '0 natija'}
            </div>

            <Pagination
              current={safePage}
              total={totalPages}
              onChange={p => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
