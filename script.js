// ==========================================
// 🧠 PRO-MEMO LIBRARY (Бібліотека мемоізації)
// ==========================================

const stats = { hits: 0, misses: 0 };
const updateStats = (type) => {
    stats[type]++;
    document.getElementById(`${type}Count`).innerText = stats[type];
};

/**
 * 1. Базова мемоізація з підтримкою обмеження пам'яті (LRU Cache)
 */
const memoize = (fn, maxSize = 100) => {
    const cache = new Map();
    return (...args) => {
        const key = JSON.stringify(args);
        if (cache.has(key)) {
            updateStats('hits');
            // LRU: Оновлюємо позицію (видаляємо і ставимо в кінець)
            const val = cache.get(key);
            cache.delete(key);
            cache.set(key, val);
            return val;
        }
        updateStats('misses');
        const result = fn(...args);
        cache.set(key, result);
        
        // Очищення старих даних, якщо кеш переповнено
        if (cache.size > maxSize) {
            const oldestKey = cache.keys().next().value;
            cache.delete(oldestKey);
        }
        return result;
    };
};

/**
 * 2. Мемоізація з кастомним генератором ключів
 */
const memoizeWith = (keyResolver, fn) => {
    const cache = new Map();
    return (...args) => {
        const key = keyResolver(...args);
        if (cache.has(key)) { updateStats('hits'); return cache.get(key); }
        updateStats('misses');
        const result = fn(...args);
        cache.set(key, result);
        return result;
    };
};

/**
 * 3. Асинхронна мемоізація (для fetch/API)
 */
const memoizeAsync = (asyncFn) => {
    const cache = new Map();
    return async (...args) => {
        const key = JSON.stringify(args);
        if (cache.has(key)) { updateStats('hits'); return cache.get(key); }
        updateStats('misses');
        
        // Зберігаємо сам Promise, щоб паралельні виклики чекали один результат
        const promise = asyncFn(...args);
        cache.set(key, promise);
        try {
            return await promise;
        } catch (err) {
            cache.delete(key); // Якщо помилка - видаляємо з кешу
            throw err;
        }
    };
};

/**
 * 4. Мемоізація з таймером життя (TTL)
 */
const memoizeExpiring = (fn, ttlMs) => {
    const cache = new Map();
    return (...args) => {
        const key = JSON.stringify(args);
        const now = Date.now();
        
        if (cache.has(key)) {
            const entry = cache.get(key);
            if (now < entry.expiry) {
                updateStats('hits');
                return entry.value;
            }
            cache.delete(key); // Час вийшов
        }
        
        updateStats('misses');
        const result = fn(...args);
        cache.set(key, { value: result, expiry: now + ttlMs });
        return result;
    };
};

// ==========================================
// 🎮 UI TEST RUNNER
// ==========================================

const print = (id, msg) => document.getElementById(id).innerText = msg;

// 1. Fibonacci Benchmark
const slowFib = (n) => n <= 1 ? n : slowFib(n - 1) + slowFib(n - 2);
const fastFib = memoize(slowFib);

document.getElementById('btnFibNormal').onclick = () => {
    print('outFib', 'Обчислення... (може зависнути)');
    setTimeout(() => {
        const t0 = performance.now();
        const res = slowFib(40);
        const t1 = performance.now();
        print('outFib', `Результат: ${res}\nЧас: ${(t1 - t0).toFixed(0)} мс`);
    }, 10);
};

document.getElementById('btnFibMemo').onclick = () => {
    const t0 = performance.now();
    const res = fastFib(40);
    const t1 = performance.now();
    print('outFib', `Результат: ${res}\nЧас: ${(t1 - t0).toFixed(2)} мс`);
};

// 2. Custom Key
const processUser = (user) => `Обчислено секретний хеш для ${user.name}`;
const memoUser = memoizeWith(u => u.id, processUser); // Ключ кешу - ID юзера
document.getElementById('btnObjCache').onclick = () => {
    const res = memoUser({ id: 1, name: "Вадим" });
    print('outObj', res);
};

// 3. Async API
const mockApi = async (id) => {
    return new Promise(resolve => {
        setTimeout(() => resolve(`Дані з сервера для ID: ${id} (Затримка 1.5с)`), 1500);
    });
};
const memoApi = memoizeAsync(mockApi);
document.getElementById('btnApi').onclick = async () => {
    print('outApi', '⏳ Завантаження...');
    const t0 = performance.now();
    const res = await memoApi(777);
    const t1 = performance.now();
    print('outApi', `${res}\nВитрачено: ${(t1-t0).toFixed(0)} мс`);
};

// 4. TTL Expiring
const getTimeData = () => new Date().toLocaleTimeString();
const ttlMemo = memoizeExpiring(getTimeData, 3000); // Кеш на 3 секунди
document.getElementById('btnTtl').onclick = () => {
    print('outTtl', `Поточний збережений час: ${ttlMemo()}`);
};