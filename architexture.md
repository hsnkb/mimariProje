
Kullandığım teknolojiler ve nedenleri
- Node.js + Express
- Mock DB (db.json, in-memory)
- Basit token (base64 username:role)

Ödeme akışının mantığı
- Kullanıcı /pay endpoint'ine courseId gönderir.
- Backend ödeme sağlayıcı yerine “simüle edilmiş ödeme” yapar
- Ödeme objesi db.payments içine kaydedilir; kullanıcıya purchasedCourses olarak kursId eklenir.
- Gerçek uygulamada: frontend ödeme sağlayıcısına yönlendirip, callback doğrulama yapılabilir ödeme doğrulanınca veritabanına yazılır.

Eşleştirme  mantığı
- Kullanıcı request-live ile canlı ders talebi oluşturur.
- Basit atama: uygun eğitmenlerden ilki atanır. Atama sonrası:
  - liveRequest.status = 'assigned' ve instructorId eklenir
  - Eğitmenin notifications array'ine bir bildirim eklenir

Sistemin gelecekte nasıl ölçeklenebileceği
- Veritabanı: db.json yerine PostgreSQL kullanılabilir; kullanıcı, kurs, ödeme vb. tablolar kullanılabilir
- Ödeme: Ödeme sağlayıcılarının test/sandbox API'leri entegre edilip; güvenlik için webhook doğrulama, idempotency anahtarları ve PCI uyumluluğu eklenebilir.
- Eşleştirme: Gerçek zamanlı atamalar için Redis kullanılabilir; eğitmenlerin durumlarını (online/ meşgul) gerçek zamanlı olarak planlanabilir(WebSocket).
- Ölçek: API gateway + load balancer; stateless uygulama sunucuları, state için Redis (oturumlar, kuyruklar) ve arka plan görevleri için worker'lar
- İzleme ve Gözlemlenebilirlik: Logs, metrics, tracing eklenebilir

