import argparse,os,http.server
parser=argparse.ArgumentParser()
parser.add_argument('--port',type=int,default=int(os.getenv('PORT','5173')))
parser.add_argument('--host',default='0.0.0.0')
args,_=parser.parse_known_args()
os.chdir('client')
http.server.ThreadingHTTPServer((args.host,args.port),http.server.SimpleHTTPRequestHandler).serve_forever()
