// Независимый пример частичного обновления без мутации исходного объекта.
const book = { id: 7, title: 'Алгоритмы', available: true };
const changes = { title: 'Новое название' };
const updated = { ...book, ...changes, id: book.id };
console.log('Исходная книга:', book);
console.log('Изменения:', changes);
console.log('Результат:', updated);