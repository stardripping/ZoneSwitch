# Check the CSS vertical budget, treating the two OS bars as outside the WebView.
def height(h):
    if h<=774:
        card=max(125,min(h*.5-198,182))
        return 63+2*card+(45 if h<=665 else 47)+24+(187 if h<=665 else 195)+49+18
    head=min(90,.096*h)
    if h<879:
        return head+2*min(210,max(150,h*.452-191))+54+32+224+54+18
    return head+2*min(210,max(180,.452*h-208))+59+(44+272 if h>=960 else 38+247)+54+18
for h in [640,660,680,695,710,732,750,762,775,780,805,824,856,878,879,895,900,932,960,1000]:
    print(h,'content',round(height(h),1),'bottom clearance',round(h-height(h)+18,1))
assert all(h-height(h)+18>=15.9 for h in range(640,1081))
