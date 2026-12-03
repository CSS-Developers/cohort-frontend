def lum(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    c=[x/12.92 if x<=0.03928 else ((x+0.055)/1.055)**2.4 for x in c]
    return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]
def cr(a,b):
    la,lb=sorted([lum(a),lum(b)],reverse=True); return (la+0.05)/(lb+0.05)
pairs=[("#0A7D87","#FFFFFF"),("#0B7A85","#FFFFFF"),("#6D4AE8","#FFFFFF"),("#15803D","#FFFFFF"),("#C2410C","#FFFFFF"),("#0C1720","#FFC81E"),
("#166534","#DDF7C8"),("#B91C1C","#FFE1E1"),("#5B6474","#F6F8FB"),("#0A7D87","#E6F6F7"),("#22C3D1","#171D2B"),("#0F1420","#22C3D1"),
("#A78BFA","#171D2B"),("#FB923C","#171D2B"),("#9AA4B5","#0F1420"),("#5B6474","#FFFFFF"),("#0C1720","#FF8A3D"),("#4ADE80","#14261C"),("#FCA5A5","#2A1618")]
for a,b in pairs: print(a,b,round(cr(a,b),2))
